# Wave Messenger

A real-time messenger prototype with a responsive Bengali interface.
For container hosting, see [DEPLOY.md](DEPLOY.md). The hosted build is a demo
and does not provide verified accounts or private messaging guarantees.

## Windows-এ চালু করুন

Node.js 20 বা নতুন সংস্করণ ইনস্টল থাকলে `start.cmd` ডাবল-ক্লিক করুন।
তারপর ব্রাউজারে http://127.0.0.1:3000 খুলুন। দুটি আলাদা browser tab-এ
আলাদা নাম দিয়ে যোগ দিয়ে চ্যাট পরীক্ষা করতে পারবেন।

## Run

Install Node.js 20 or newer, then open a terminal in this folder and run:

    npm start

Open http://127.0.0.1:3000 in your browser. No package installation is needed.
To try two people, open a separate browser tab or private window, join with a
different name, and use **+** to start a chat. Each tab keeps its chosen profile
in session storage. A new chat is visible to both participants.

Messages and profiles are saved in `data/store.json`. Keep a copy of that file
if you want to retain the local history. To use a different port, set the
`PORT` environment variable before starting.

## Features

- Direct conversations, live updates, replies and persistent history
- Member search, chat search, unread indicators and draft retention
- Emoji picker, Enter to send and Shift+Enter for a new line
- Responsive desktop and mobile layouts

## Test

    npm test

The test uses a temporary data directory and checks multiple messages, replies,
separate conversations and persistence after a restart.

## Scope

This is a local prototype. Profiles are selected by name and are not verified
accounts. The server listens on the local machine. It has not been deployed as a
public messaging service.
