# Daymark — Voice-Driven Task Manager

A lightweight task manager for getting the to-dos out of your head and into a clear, calm list. Tasks are stored in your browser; no account or backend is needed.

## Run locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. Run the parser unit tests with `npm test`; run a production type-check and build with `npm run build`.

## Voice and text commands

Use the microphone button or enter the same natural-language command in the command field:

- **Add:** “Add task buy groceries tomorrow at 5 pm”, “Remind me to call mom on Friday”, “Add high priority task finish report”
- **Complete:** “Mark buy groceries as done”, “Complete task 2”
- **Delete:** “Delete the groceries task”, “Remove task 3”
- **Edit:** “Rename task 2 to submit assignment”, “Change the due date of task 1 to Monday”
- **Filter:** “Show today’s tasks”, “Show completed tasks”, “Show high priority tasks”, “Show all tasks”
- **Clear completed:** “Delete all completed tasks”
- **Help:** “What can I say?”

Task numbers refer to the current list order. Task names use fuzzy matching to make voice commands more forgiving. You can also create, edit, complete, and delete tasks directly in the interface.

## Browser support

Chrome and Microsoft Edge are recommended for voice recognition. Speech input uses the Web Speech API and requires microphone permission; the app remains fully usable with text commands when recognition is unsupported or unavailable. Spoken confirmations use SpeechSynthesis and can be muted. Due-time notifications are optional and require browser permission. Browser notification scheduling depends on the app being open.

## Project structure

```text
src/
  components/  Reusable task-list UI
  hooks/       Task persistence, speech recognition, and speech synthesis
  lib/         Command parser, browser storage, date utilities, and parser tests
  types/       Shared task and command types
  App.tsx      Main app layout and command orchestration
```
