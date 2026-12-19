# Pookie

A desktop companion who lives in the bottom-left corner of your screen. She hides just off-screen and pops out when you call her, reminds you about your tasks, makes you take breaks and eat, keeps your notes, flirts with you, and gets mad if you poke her too much.

## Start her

Double-click **Pookie.lnk** in this folder. You can also run `npm start` from this folder.

To have her start when Windows starts, turn on **Start with Windows** in her Setup tab, or right-click her icon in the system tray.

## Play with her

When she hides, she goes completely off-screen. Move your mouse into the bottom-left corner of the screen to wake her. If she's been hidden for a while, she pretends she wasn't sleeping.

| Do this | What happens |
| --- | --- |
| Move the mouse into the bottom-left corner | She wakes up, slides out and shows her menu |
| Click 🌙 in her menu | She hides off-screen |
| Click her | Poke. Click her head to boop her nose. Poke her too fast and she gets annoyed, then angry |
| Rub the mouse back and forth over her head | Head pats. Hearts, and an angry girlfriend calms down |
| Double-click her | Hug |
| Drag her | Pick her up. Fling her and she gets dizzy |
| Right-click her | Show or hide her menu |
| `Ctrl+Alt+G` | Call her or send her away (change it in Setup) |
| `Esc` | Close the panel, or send her back to her corner |

If she's angry, she turns her back on you. Say sorry, give her chocolate, pat her head, or wait it out.

## Talk to her

In the Talk panel, try:

- `remind me to call mom at 6pm`
- `remind me to drink water in 20 minutes`
- `remind me to submit the report tomorrow at 9:30am`
- `note: wifi password is cutie123`
- `what are my tasks?`
- `I love you`, `I miss you`, `sorry`, `tell me a joke`, `dance`, `change your outfit`

## What she looks after

All of these can be changed or turned off in Setup:

- Break every 50 minutes of screen time. She notices when you step away, and is proud of you when you come back.
- Water every 90 minutes.
- Breakfast, lunch, snack and dinner at the times you set.
- Bedtime. After it, she gets sleepy, then cross that you're still awake.
- Quiet hours, when she won't pop out on her own.

The tray icon also has **Do not disturb for 1 hour** and **Hide her completely**. While she's hidden completely or on do not disturb, task reminders arrive as Windows notifications instead. Moving the mouse into the corner brings her back from either.

Setup can turn off the corner wake-up, or leave her face peeking out of the corner while she hides.

## Make her yours

In Setup you can set her name, what she calls you, her outfit (lavender jacket, cozy sweater, festive, or a surprise each time), her size, English or Hinglish, how flirty she is, how easily she gets mad, and how often she pops out on her own. You can also add your own lines for her to say.

## Files

- Your tasks, notes and settings are saved in `pookie-data.json`. Setup has a button that opens its folder.
- `assets/stickers/` holds her expressions, made from the sticker pack in `Stickers/`.
- `src/lines.js` holds everything she says, if you want to edit her words directly.
