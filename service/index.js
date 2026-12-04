const crypto = require('node:crypto');
const http = require('node:http');
const path = require('node:path');
const express = require('express');
const bcrypt = require('bcryptjs');
const session = require('express-session');
const { WebSocket, WebSocketServer } = require('ws');
const ICAL = require('ical.js');
const {
  ObjectId,
  closeDatabase,
  connectDatabase,
  getDatabase,
  respondWithDatabaseError,
  sessionStore,
} = require('./database');

const port = process.argv.length > 2 ? process.argv[2] : 4000;
const THEME_COLOR_KEYS = ['primary', 'accent', 'background', 'surface'];
const app = express();
const server = http.createServer(app);
const webSocketServer = new WebSocketServer({ noServer: true, maxPayload: 4096 });
const isProduction = process.env.NODE_ENV === 'production';
const sessionSecret = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const sessionCookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: isProduction,
  path: '/',
};

if (isProduction && !process.env.SESSION_SECRET) {
  throw new Error('SESSION_SECRET must be set in production.');
}

if (isProduction) {
  app.set('trust proxy', 1);
}

app.use(express.json());
app.use(session({
  name: 'studytrack.sid',
  secret: sessionSecret,
  store: sessionStore,
  resave: false,
  saveUninitialized: false,
  cookie: {
    ...sessionCookieOptions,
    maxAge: 1000 * 60 * 60 * 24,
  },
}));
app.use(express.static(path.join(__dirname, 'public')));

server.on('upgrade', (request, socket, head) => {
  const pathname = new URL(request.url, 'http://localhost').pathname;
  if (pathname !== '/ws') {
    socket.destroy();
    return;
  }

  webSocketServer.handleUpgrade(request, socket, head, (webSocket) => {
    webSocketServer.emit('connection', webSocket, request);
  });
});

webSocketServer.on('connection', (webSocket) => {
  webSocket.on('message', (rawMessage) => {
    let message;
    try {
      message = JSON.parse(rawMessage.toString());
    } catch {
      webSocket.send(JSON.stringify({ type: 'error', error: 'Message must be valid JSON.' }));
      return;
    }

    if (
      !message ||
      typeof message !== 'object' ||
      Array.isArray(message) ||
      message.type !== 'chat' ||
      typeof message.text !== 'string'
    ) {
      webSocket.send(JSON.stringify({ type: 'error', error: 'Unsupported message.' }));
      return;
    }

    const text = message.text.trim();
    if (!text || Buffer.byteLength(text, 'utf8') > 500) {
      webSocket.send(JSON.stringify({
        type: 'error',
        error: 'Messages must contain 1–500 bytes of text.',
      }));
      return;
    }

    const chatMessage = JSON.stringify({
      type: 'chat',
      text,
      timestamp: new Date().toISOString(),
    });
    webSocketServer.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(chatMessage);
      }
    });
  });

  webSocket.on('error', (error) => {
    console.error('WebSocket connection failed:', error);
  });
});

async function requireAuthentication(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'Please log in to continue.' });
  }

  try {
    const database = await getDatabase();
    const user = await database.collection('users').findOne(
      { usernameKey: req.session.userId },
      { projection: { username: 1 } }
    );
    if (!user) {
      return res.status(401).json({ error: 'Please log in to continue.' });
    }

    req.user = user;
    next();
  } catch (error) {
    respondWithDatabaseError(res, 'Authentication lookup failed', error);
  }
}

function establishSession(req, userId) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((regenerateError) => {
      if (regenerateError) {
        reject(regenerateError);
        return;
      }

      req.session.userId = userId;
      req.session.save((saveError) => {
        if (saveError) {
          reject(saveError);
          return;
        }
        resolve();
      });
    });
  });
}

function getIcalDateKey(time) {
  if (!time || !Number.isInteger(time.year) || !Number.isInteger(time.month) || !Number.isInteger(time.day)) {
    return null;
  }
  return `${time.year}-${String(time.month).padStart(2, '0')}-${String(time.day).padStart(2, '0')}`;
}

async function saveIcalAssignments(database, calendar, userId, feed) {
  const feedId = feed._id.toHexString();
  const className = path.basename(feed.name, path.extname(feed.name)).trim() || 'Imported calendar';
  const assignments = calendar.getAllSubcomponents('vevent').flatMap((component, index) => {
    const calendarEvent = new ICAL.Event(component);
    if (calendarEvent.isRecurrenceException()) return [];

    const dueDate = getIcalDateKey(calendarEvent.startDate);
    if (!dueDate) return [];

    return [{
      _id: new ObjectId(),
      userId,
      name: calendarEvent.summary?.trim() || 'Untitled event',
      className,
      dueDate,
      completed: false,
      icalFeedId: feedId,
      icalEventKey: `${index}:${calendarEvent.uid || ''}`,
    }];
  });

  if (assignments.length === 0) return [];

  const result = await database.collection('assignments').bulkWrite(
    assignments.map((assignment) => ({
      updateOne: {
        filter: {
          userId,
          icalFeedId: feedId,
          icalEventKey: assignment.icalEventKey,
        },
        update: { $setOnInsert: assignment },
        upsert: true,
      },
    })),
    { ordered: true }
  );

  return Object.entries(result.upsertedIds || {}).map(([index, inserted]) => {
    const assignment = assignments[Number(index)];
    return {
      name: assignment.name,
      className: assignment.className,
      dueDate: assignment.dueDate,
      completed: assignment.completed,
      id: inserted.toHexString(),
    };
  });
}

app.post('/api/auth/register', async (req, res) => {
  const { username, password } = req.body;
  if (
    typeof username !== 'string' ||
    !/^[a-zA-Z0-9_]{3,32}$/.test(username.trim()) ||
    typeof password !== 'string' ||
    Buffer.byteLength(password, 'utf8') < 8 ||
    Buffer.byteLength(password, 'utf8') > 72
  ) {
    return res.status(400).json({
      error: 'Use a 3–32 character username (letters, numbers, underscores) and a password of 8–72 bytes.',
    });
  }

  const usernameKey = username.trim().toLowerCase();
  try {
    const database = await getDatabase();
    const users = database.collection('users');
    const user = {
      username: username.trim(),
      usernameKey,
      passwordHash: await bcrypt.hash(password, 12),
    };
    await users.insertOne(user);
    await establishSession(req, usernameKey);
    res.status(201).json({ username: user.username });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ error: 'That username is already registered.' });
    }
    respondWithDatabaseError(res, 'Registration failed', error);
  }
});

app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body;
  if (typeof username !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'Username and password are required.' });
  }

  try {
    const database = await getDatabase();
    const usernameKey = username.trim().toLowerCase();
    const user = await database.collection('users').findOne({ usernameKey });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }

    await establishSession(req, usernameKey);
    res.json({ username: user.username });
  } catch (error) {
    respondWithDatabaseError(res, 'Login failed', error);
  }
});

app.post('/api/auth/logout', (req, res) => {
  req.session.destroy((error) => {
    if (error) {
      console.error('Logout failed:', error);
      res.status(500).json({ error: 'Could not log out. Please try again.' });
      return;
    }

    res.clearCookie('studytrack.sid', sessionCookieOptions);
    res.status(204).end();
  });
});

app.get('/api/auth/me', requireAuthentication, (req, res) => {
  res.json({ username: req.user.username });
});

app.get('/api/preferences/theme', requireAuthentication, async (req, res) => {
  try {
    const database = await getDatabase();
    const user = await database.collection('users').findOne(
      { usernameKey: req.session.userId },
      { projection: { theme: 1 } }
    );
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }
    res.json({ theme: user.theme || null });
  } catch (error) {
    respondWithDatabaseError(res, 'Loading theme preferences failed', error);
  }
});

app.put('/api/preferences/theme', requireAuthentication, async (req, res) => {
  const submittedTheme = req.body?.theme;
  if (
    !submittedTheme ||
    typeof submittedTheme !== 'object' ||
    Array.isArray(submittedTheme) ||
    THEME_COLOR_KEYS.some(
      (key) => typeof submittedTheme[key] !== 'string' || !/^#[\da-f]{6}$/i.test(submittedTheme[key])
    )
  ) {
    return res.status(400).json({ error: 'Choose a valid six-digit hex value for each theme color.' });
  }

  const theme = Object.fromEntries(
    THEME_COLOR_KEYS.map((key) => [key, submittedTheme[key].toLowerCase()])
  );
  try {
    const database = await getDatabase();
    const result = await database.collection('users').updateOne(
      { usernameKey: req.session.userId },
      { $set: { theme } }
    );
    if (result.matchedCount !== 1) {
      return res.status(404).json({ error: 'User not found.' });
    }
    res.json({ theme });
  } catch (error) {
    respondWithDatabaseError(res, 'Saving theme preferences failed', error);
  }
});

app.get('/api/assignments', requireAuthentication, async (req, res) => {
  try {
    const database = await getDatabase();
    const completed = req.query.completed === 'true';
    const assignments = await database.collection('assignments')
      .find(
        {
          userId: req.session.userId,
          completed: completed ? true : { $ne: true },
        },
        { projection: { userId: 0 } }
      )
      .sort({ _id: 1 })
      .toArray();
    res.json(assignments.map(({ _id, id, ...assignment }) => ({
      ...assignment,
      id: id || _id.toHexString(),
    })));
  } catch (error) {
    respondWithDatabaseError(res, 'Loading assignments failed', error);
  }
});

app.get('/api/ical-feed', requireAuthentication, async (req, res) => {
  try {
    const database = await getDatabase();
    const feeds = await database.collection('icalFeeds')
      .find(
        { userId: req.session.userId },
        { projection: { userId: 0, contentHash: 0 } }
      )
      .sort({ createdAt: 1, _id: 1 })
      .toArray();
    res.json(feeds.map(({ _id, id, ...feed }) => ({
      ...feed,
      id: id || _id.toHexString(),
    })));
  } catch (error) {
    respondWithDatabaseError(res, 'Loading iCalendar feed failed', error);
  }
});

app.post(
  '/api/ical-feed',
  requireAuthentication,
  express.text({ type: 'text/calendar', limit: '1mb' }),
  async (req, res) => {
    let fileName;
    try {
      fileName = decodeURIComponent(req.get('X-Calendar-Filename') || '');
    } catch {
      return res.status(400).json({ error: 'Calendar file name is invalid.' });
    }
    fileName = path.basename(fileName.replace(/\\/g, '/')).trim();
    if (
      !fileName ||
      fileName.length > 255 ||
      !fileName.toLowerCase().endsWith('.ics') ||
      typeof req.body !== 'string' ||
      !req.body.includes('BEGIN:VCALENDAR') ||
      !req.body.includes('END:VCALENDAR')
    ) {
      return res.status(400).json({ error: 'Choose a valid .ics calendar file.' });
    }

    let calendar;
    try {
      calendar = new ICAL.Component(ICAL.parse(req.body));
      if (calendar.name !== 'vcalendar' || calendar.getAllSubcomponents('vevent').length === 0) {
        return res.status(400).json({ error: 'The .ics file must contain at least one calendar event.' });
      }
    } catch (error) {
      console.error('Parsing uploaded iCalendar file failed:', error);
      return res.status(400).json({ error: 'The .ics file could not be parsed.' });
    }

    try {
      const database = await getDatabase();
      const feeds = database.collection('icalFeeds');
      const contentHash = crypto.createHash('sha256').update(req.body).digest('hex');
      let existingFeed = await feeds.findOne({
        userId: req.session.userId,
        contentHash,
      });
      if (!existingFeed) {
        existingFeed = await feeds.findOne({
          userId: req.session.userId,
          content: req.body,
        });
      }
      if (existingFeed) {
        if (!existingFeed.contentHash) {
          await feeds.updateOne(
            { _id: existingFeed._id, contentHash: { $exists: false } },
            { $set: { contentHash } }
          );
        }
        const assignments = await saveIcalAssignments(
          database,
          calendar,
          req.session.userId,
          existingFeed
        );
        return res.json({
          id: existingFeed._id.toHexString(),
          name: existingFeed.name,
          duplicate: true,
          assignments,
        });
      }

      const feed = {
        userId: req.session.userId,
        name: fileName,
        content: req.body,
        contentHash,
        createdAt: new Date().toISOString(),
      };
      const { insertedId } = await feeds.insertOne(feed);
      const assignments = await saveIcalAssignments(
        database,
        calendar,
        req.session.userId,
        { ...feed, _id: insertedId }
      );
      res.status(201).json({
        id: insertedId.toHexString(),
        name: fileName,
        duplicate: false,
        assignments,
      });
    } catch (error) {
      if (error.code === 11000) {
        try {
          const database = await getDatabase();
          const existingFeed = await database.collection('icalFeeds').findOne({
            userId: req.session.userId,
            contentHash: crypto.createHash('sha256').update(req.body).digest('hex'),
          });
          if (existingFeed) {
            const assignments = await saveIcalAssignments(
              database,
              calendar,
              req.session.userId,
              existingFeed
            );
            return res.json({
              id: existingFeed._id.toHexString(),
              name: existingFeed.name,
              duplicate: true,
              assignments,
            });
          }
        } catch (lookupError) {
          return respondWithDatabaseError(res, 'Checking duplicate iCalendar feed failed', lookupError);
        }
      }
      respondWithDatabaseError(res, 'Saving iCalendar feed failed', error);
    }
  }
);

app.delete('/api/ical-feed/:id', requireAuthentication, async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ error: 'iCalendar feed not found.' });
  }

  try {
    const database = await getDatabase();
    const result = await database.collection('icalFeeds').deleteOne({
      userId: req.session.userId,
      _id: new ObjectId(req.params.id),
    });
    if (result.deletedCount === 0) {
      return res.status(404).json({ error: 'iCalendar feed not found.' });
    }
    res.status(204).end();
  } catch (error) {
    respondWithDatabaseError(res, 'Deleting iCalendar feed failed', error);
  }
});

app.post('/api/assignments', requireAuthentication, async (req, res) => {
  const { name, className, dueDate } = req.body;
  if (
    typeof name !== 'string' ||
    !name.trim() ||
    typeof className !== 'string' ||
    !className.trim() ||
    typeof dueDate !== 'string' ||
    !dueDate.trim()
  ) {
    return res.status(400).json({
      error: 'Name, class, and due date are required.',
    });
  }

  try {
    const database = await getDatabase();
    const assignment = {
      userId: req.session.userId,
      name: name.trim(),
      className: className.trim(),
      dueDate: dueDate.trim(),
      completed: false,
    };

    const { insertedId } = await database.collection('assignments').insertOne(assignment);
    const { userId, ...responseAssignment } = assignment;
    responseAssignment.id = insertedId.toHexString();
    res.status(201).json(responseAssignment);
  } catch (error) {
    respondWithDatabaseError(res, 'Saving assignment failed', error);
  }
});

app.patch('/api/assignments/:id', requireAuthentication, async (req, res) => {
  const { name, className, dueDate } = req.body;
  if (
    typeof name !== 'string' ||
    !name.trim() ||
    typeof className !== 'string' ||
    !className.trim() ||
    typeof dueDate !== 'string' ||
    !dueDate.trim()
  ) {
    return res.status(400).json({
      error: 'Name, class, and due date are required.',
    });
  }
  if (!ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ error: 'Assignment not found.' });
  }

  try {
    const database = await getDatabase();
    const assignments = database.collection('assignments');
    const filter = {
      userId: req.session.userId,
      $or: [
        { _id: new ObjectId(req.params.id) },
        { id: req.params.id },
      ],
    };
    const result = await assignments.updateOne(filter, {
      $set: {
        name: name.trim(),
        className: className.trim(),
        dueDate: dueDate.trim(),
      },
    });

    if (result.matchedCount === 0) {
      return res.status(404).json({ error: 'Assignment not found.' });
    }

    const assignment = await assignments.findOne(
      filter,
      { projection: { userId: 0 } }
    );
    const { _id, id, ...responseAssignment } = assignment;
    res.json({
      ...responseAssignment,
      id: id || _id.toHexString(),
    });
  } catch (error) {
    respondWithDatabaseError(res, 'Updating assignment failed', error);
  }
});

app.patch('/api/assignments/:id/completion', requireAuthentication, async (req, res) => {
  const { completed } = req.body;
  if (typeof completed !== 'boolean') {
    return res.status(400).json({ error: 'Completion status must be true or false.' });
  }
  if (!ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ error: 'Assignment not found.' });
  }

  try {
    const database = await getDatabase();
    const assignments = database.collection('assignments');
    const filter = {
      userId: req.session.userId,
      $or: [
        { _id: new ObjectId(req.params.id) },
        { id: req.params.id },
      ],
    };
    const update = completed
      ? {
          $set: { completed: true, completedOn: new Date().toISOString() },
        }
      : {
          $set: { completed: false },
          $unset: { completedOn: '' },
        };
    const result = await assignments.updateOne(filter, update);

    if (result.matchedCount === 0) {
      return res.status(404).json({ error: 'Assignment not found.' });
    }

    const assignment = await assignments.findOne(
      filter,
      { projection: { userId: 0 } }
    );
    const { _id, id, ...responseAssignment } = assignment;
    res.json({
      ...responseAssignment,
      id: id || _id.toHexString(),
    });
  } catch (error) {
    respondWithDatabaseError(res, 'Updating assignment completion failed', error);
  }
});

app.delete('/api/assignments/:id', requireAuthentication, async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ error: 'Assignment not found.' });
  }

  try {
    const database = await getDatabase();
    const result = await database.collection('assignments').deleteOne({
      userId: req.session.userId,
      $or: [
        { _id: new ObjectId(req.params.id) },
        { id: req.params.id },
      ],
    });
    if (result.deletedCount === 0) {
      return res.status(404).json({ error: 'Assignment not found.' });
    }
    res.status(204).end();
  } catch (error) {
    respondWithDatabaseError(res, 'Deleting assignment failed', error);
  }
});

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

app.get('/{*path}', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

connectDatabase()
  .then(() => {
    server.listen(port, () => {
      console.log('Connected to MongoDB.');
      console.log(`Listening on port ${port}`);
    });
  })
  .catch(async (error) => {
    console.error('Could not connect to MongoDB. Check your connection settings and network access.', error);
    await closeDatabase();
    process.exitCode = 1;
  });
