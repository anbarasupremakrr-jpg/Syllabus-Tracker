# SyllabusTrack

A simple web app for college students to track their syllabus topic by topic, see progress per subject, and get a daily target before each exam date.

Built with plain **HTML, CSS and JavaScript**. No frameworks, no backend, no sign-up. Your data stays in your browser (LocalStorage).

**Live demo:** https://YOUR-USERNAME.github.io/SyllabusTrack/

![SyllabusTrack screenshot](assets/screenshots/home.png)

## Features

- Add subjects with a code and an exam date
- Add units and paste topics in bulk (one per line)
- Tick topics off, completed topics get a highlighter stroke
- Progress bars for each subject and overall
- Exam countdown with an urgent warning in the last 7 days
- Daily target: "Aim for 3 topics a day to finish in time"
- Difficulty tag on every topic (Easy, Medium, Hard)
- Mark weak topics and filter: All, Pending, Weak, Hard
- Study streak counter
- Dark mode
- Export and import your data as a JSON backup
- Responsive, works on phone and laptop

## How to run

1. Download or clone this repository
2. Open `index.html` in any modern browser

```bash
git clone https://github.com/YOUR-USERNAME/SyllabusTrack.git
cd SyllabusTrack
```

No build step or installation needed.

## Deploy on GitHub Pages

1. Push the code to a GitHub repository
2. Go to **Settings > Pages**
3. Under **Build and deployment**, choose **Deploy from a branch**
4. Select the `main` branch and `/ (root)` folder, then **Save**
5. After a minute your site is live at `https://YOUR-USERNAME.github.io/SyllabusTrack/`

## Project structure

```
SyllabusTrack/
├── index.html
├── css/
│   └── style.css
├── js/
│   └── script.js
├── assets/
│   └── screenshots/
├── README.md
├── LICENSE
└── .gitignore
```

## Data and privacy

Everything is saved in your browser's LocalStorage under the key `syllabustrack:v1`. Clearing browser data removes it, so use **Export** now and then to keep a backup file.

## Ideas for future work

- Calendar view of exam dates
- Pomodoro timer linked to a topic
- Cloud sync with Firebase
- Installable PWA with offline support

## License

Released under the [MIT License](LICENSE).
