# OrbitLearn Source Material Folder Structure

Use this folder as the approved source of truth for quiz generation. The app should generate the first quiz pass from the textbook `Questions` / `Exercises` / `Q&A` section only.

## Required structure

```text
app/sources/
└── CBSE/
    └── Class 10/
        ├── Mathematics/
        │   ├── Chapter 1 - Real Numbers/
        │   ├── Chapter 2 - Polynomials/
        │   └── ...
        ├── Science/
        │   ├── Chapter 1 - Chemical Reactions and Equations/
        │   ├── Chapter 2 - Acids, Bases and Salts/
        │   └── ...
        ├── Social Science/
        ├── English/
        ├── Hindi/
        └── Sanskrit/
```

## Step-by-step source supply process

1. Choose the exact board, class, subject, and chapter.
2. Open the matching folder under `app/sources/CBSE/Class 10/<Subject>/<Chapter>/`.
3. Add only the approved textbook PDF/text for that exact chapter.
4. Do not mix chapters or subjects in the same folder.
5. Update `app/approved-sources.js` with the file name, chapter number, chapter name, and source URL.
6. Keep `availableQuestions` equal to the number of textbook Q&A/exercise questions currently supported locally.
7. In the app, select the subject and chapter, then click `Generate Text Book Q&A`.
8. Review generated quiz items in `Review` before publishing.

## Generation rules

- Primary generation must use only the approved chapter folder.
- First pass must extract/convert only textbook Questions/Q&A/exercise content.
- 30/50 supplement generation remains hidden until Text Book Q&A generation exists for the chapter.
- Web supplement questions must be labelled as review-only and must never auto-publish.
