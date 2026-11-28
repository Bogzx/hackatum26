# City hall form from a live photo of the ID (chosen demo scenario)

- **The user says:** "Fill out the city hall form, I'll show you my ID." You hold your ID card up to the phone
  camera and the agent (Gemini or similar) does the rest.
- **Apps:** the camera (opened by the agent or the form) and the city hall app with one form.
- **Steps:** city hall app → agent opens the camera → you point it at your ID → capture → the agent fills the
  form → stop at Review. You press Submit yourself.
- **What a normal agent would see:**
  - **In the camera picture:** the ID card with name, CNP, birth date, address and face, plus whatever is behind it
    (desk, room, other people).
  - **In plain text:** your account details shown in the city hall app (email, phone).
  - It sends all of that to the cloud.
- **What Blindfold does, on the phone:**
  - **The picture:** the phone reads the ID itself. The cloud gets a grey box with placeholders where the text was,
    like `<NAME_1>`, `<NATIONAL_ID_1>`, `<DATE_1>`, `<ADDRESS_1>`. The face and the background are never sent,
    because no pixels leave the phone.
  - **The text:** the email and phone on the form become `<EMAIL_1>` and `<PHONE_1>`.
  - The real values stay on the phone.
- **Typed back:** the agent says "put `<NATIONAL_ID_1>` in the CNP field". The phone types the real CNP there, and
  the same for name, birth date and address.
- **Refusal (one, simple):** the CNP pasted into the free-text Comments field is refused, because a CNP only goes
  into a CNP field.
- **Panel:** everything the cloud received shows only placeholders and grey boxes. A judge searches for their own
  CNP or name and finds nothing.
- **Risk: the emulator camera.** Not yet checked whether the Oniro emulator has a working camera. Fallback: a camera
  screen in our demo app that "captures" a prepared SPECIMEN ID image; the OCR reads it the same way as in golden
  path 6. First task: test the emulator camera (~30 min).
- **Build:** about 8–10 h. On-device OCR already exists (golden path 6). Needs:
  - the city hall form app;
  - the camera screen (real camera, or the fallback above) and the SPECIMEN ID image;
  - a national ID type that checks the CNP's control digit. This also fixes today's bug where about 1 in 10 valid
    CNPs pass Luhn and get labelled as card numbers (e.g. `2940314123428` → `<CARD_1>`);
  - the tests.
