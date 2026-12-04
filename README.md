# Assignment Organizer

[My Notes](notes.md)

My app is meant to help students better track their assignments between all their classes. Students will be able to add assignments to an organized list of assignments with filters like due date, class, est. lenght, etc. It will also have a login to keep students seperate from one another.

> [!NOTE]
> This is a template for your startup application. You must modify this `README.md` file for each phase of your development. You only need to fill in the section for each deliverable when that deliverable is submitted in Canvas. Without completing the section for a deliverable, the TA will not know what to look for when grading your submission. Feel free to add additional information to each deliverable description, but make sure you at least have the list of rubric items and a description of what you did for each item.

> [!NOTE]
> If you are not familiar with Markdown then you should review the [documentation](https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax) before continuing.

### Elevator pitch

Students will be able to stay more organized as they go through a semester and will be able to better manage there time. This will allow students to spend time effectively and mimize late assignments and maximze free time for having fun.

### Design

![Design image](Layout.jpeg)



### Key features

- Add assignment button that prompts you to enter assignment name, due date, est. time, etc.
- Filter that fitlers based on assignment name, due date, est. time, etc.
- Completion button where you can see and track everything you have accomplished
- Theme settings with preset palettes and custom colors saved to each account

### Technologies

I am going to use the required technologies in the following ways.

- **HTML** - Core stuctural elements and text layout of the app
- **CSS** - style and format the interface, colorcoding for classes and assignment due dates
- **React** - updates the page to make changes when a user interacts like making a new assignment
- **Service** - receive and handle requests from the client, does operations like getting students assignments list(Google classrom API)
- **DB/Login** - manage and control user authitcation
- **WebSocket** - creates real time interation between the user and the app

## 🚀 Specification Deliverable

> [!NOTE]
> Fill in this sections as the submission artifact for this deliverable. You can refer to this [example](https://github.com/webprogramming260/startup-example/blob/main/README.md) for inspiration.

For this deliverable I did the following. I checked the box `[x]` and added a description for things I completed.

- [x] I completed the prerequisites for this deliverable (Git commit requirement)
- [x] Proper use of Markdown
- [x] A concise and compelling elevator pitch
- [x] Description of key features
- [x] Description of how you will use each technology including your 3rd party API and use of WebSocket
- [x] One or more rough sketches of your application. Images must be embedded in this file using Markdown image references.

## 🚀 AWS deliverable

For this deliverable I did the following. I checked the box `[x]` and added a description for things I completed.

- [x] **Rented EC2 server** - just followed the directions
- [x] **Leased domain name** - got my domain name
- [x] **Server accessible** from my domain: [https://startup.assignmentsort.click]

## 🚀 HTML deliverable

For this deliverable I did the following. I checked the box `[x]` and added a description for things I completed.

- [x] I completed the prerequisites for this deliverable (Simon deployed, GitHub link, Git commits)
- [x] **HTML pages** - Created 4 html pages for the layout of my website
- [x] **Proper HTML element usage** - use html elements to create the framework
- [x] **Links** - Each page is linked to each other
- [x] **Text** - there is text explaining what the purpose of the website is
- [ ] **3rd party API placeholder** - I'm not sure how an api will be used yet, I don't understand enough about api's
- [x] **Images** - added images to help design look good
- [x] **Login placeholder** - added a login and sign up option
- [x] **DB data placeholder** - made aplace where the data of the assignmetns will be shown
- [x] **WebSocket placeholder** - have specfic user creditals shown

## 🚀 CSS deliverable

For this deliverable I did the following. I checked the box `[x]` and added a description for things I completed.

- [x] I completed the prerequisites for this deliverable (Simon deployed, GitHub link, Git commits)
- [x] **Visually appealing colors and layout. No overflowing elements.** -I have a dark blue theme that looks nice and polished
- [x] **Use of a CSS framework** - used them throughout
- [x] **All visual elements styled using CSS** - I styled the html using CSS
- [x] **Responsive to window resizing using flexbox and/or grid display** - It is responsvie to window resizing
- [x] **Use of a imported font** - imported from google
- [x] **Use of different types of selectors including element, class, ID, and pseudo selectors** - I completed this

## 🚀 React part 1: Routing deliverable

For this deliverable I did the following. I checked the box `[x]` and added a description for things I completed.

- [x] I completed the prerequisites for this deliverable (Simon deployed, GitHub link, Git commits)
- [x] **Bundled using Vite** - Used the commands to bundle using Vite
- [x] **Components** - Added the components 
- [x] **Router** - Used a router to route between pages

## 🚀 React part 2: Reactivity deliverable

For this deliverable I did the following. I checked the box `[x]` and added a description for things I completed.

- [x] I completed the prerequisites for this deliverable 
- [x] **All functionality implemented or mocked out** - I have completed and mocked out fuctionality of the whole app
- [x] **Hooks** - i have added the hooks needed

## 🚀 Service deliverable

For this deliverable I did the following. I checked the box `[x]` and added a description for things I completed.

- [x] I completed the prerequisites for this deliverable (Simon deployed, GitHub link, Git commits)
- [x] **Node.js/Express HTTP service** - Built an Express server in `service/index.js` that listens on port 4000.
- [x] **Static middleware for frontend** - Added Express static middleware to serve files from the `public` directory.
- [x] **Calls to third party endpoints** - The assignments page fetches and displays a quote from the DummyJSON Quotes API.
- [x] **Backend service endpoints** - Added endpoints to list, add, complete, reopen, and delete assignments; assignment data is stored in MongoDB.
- [x] **Frontend calls service endpoints** - The assignments page uses `fetch` to load, create, complete, delete, and reopen assignments through the service API.
- [x] **Supports registration, login, logout, and restricted endpoint** - Added account registration and login with server-side sessions, a logout action, and assignment API routes that require an authenticated session. User accounts, assignments, and sessions are stored in MongoDB.
- [x] **Uses BCrypt to hash passwords** - Passwords are hashed with `bcryptjs` before their hashes are stored in MongoDB.

## 🚀 DB deliverable

For this deliverable I did the following. I checked the box `[x]` and added a description for things I completed.

- [x] I completed the prerequisites for this deliverable (Simon deployed, GitHub link, Git commits)
- [x] **Stores data in MongoDB** - The backend connects to the `studytrack` MongoDB database. Assignments are persisted per user, including completion status and completion date. MongoDB connection setup and helpers are in `service/database.js`.
- [x] **Imports iCalendar files** - Users can upload multiple `.ics` files; each calendar event is saved as an assignment, and duplicate uploads do not create duplicate assignments.
- [x] **Stores credentials in MongoDB** - User accounts are stored in MongoDB; passwords are hashed with BCrypt (`bcryptjs`) before storage. Login sessions are also persisted in MongoDB.

## 🚀 WebSocket deliverable

For this deliverable I did the following. I checked the box `[x]` and added a description for things I completed.

- [x] I completed the prerequisites for this deliverable (Simon deployed, GitHub link, Git commits)
- [x] **Backend listens for WebSocket connection** - The service accepts WebSocket connections at `/ws` and validates incoming chat messages.
- [x] **Frontend makes WebSocket connection** - The signed-in dashboard connects to the service's study room.
- [x] **Data sent over WebSocket connection** - Study room messages are broadcast to connected clients in real time.
- [x] **WebSocket data displayed** - The dashboard displays live messages and connection status.
- [x] **Application is fully functional** - The WebSocket study room is available alongside the existing assignment tools.
