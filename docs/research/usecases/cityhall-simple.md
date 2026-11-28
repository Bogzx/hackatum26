# City hall form from the ID photo (simple version)

- **The user says:** "Fill out the city hall form using the ID photo from my gallery." You're too lazy to type it
  all in, so you let the agent (Gemini or similar) do it.
- **Apps:** the gallery and the city hall app with one form, nothing else.
- **Steps:** gallery → open the ID photo → city hall app → fill the form → stop at Review. You press Submit yourself.
- **What a normal agent would see:**
  - **In the photo:** your ID card with name, CNP, birth date, address and face, plus the other photos around it in
    the gallery.
  - **In plain text:** your account details already shown in the city hall app (email, phone).
  - It screenshots all of that and sends it to the cloud.
- **What Blindfold does, on the phone:**
  - **The photo:** the phone reads the ID card itself. The cloud gets a grey box with placeholders where the text was,
    like `<NAME_1>`, `<NATIONAL_ID_1>`, `<DATE_1>` and `<ADDRESS_1>`. The face and the other photos are never sent,
    because no pixels leave the phone.
  - **The text:** the email and phone on the form become `<EMAIL_1>` and `<PHONE_1>`.
  - The real values stay on the phone.
- **Typed back:** the agent says "put `<NATIONAL_ID_1>` in the CNP field". The phone types the real CNP there, and
  the same goes for the name, birth date and address.
- **Refusal (one, simple):** if the agent tries to put the CNP into the free-text Comments field, the phone refuses
  it, because a CNP only goes into a CNP field.
- **What the panel shows:** everything the cloud received, with only placeholders and grey boxes. A judge searches
  for their own CNP or name and finds nothing.
- **Build:** about 8–10 h. OCR on the phone already exists (golden path 6). It needs:
  - the city hall form app;
  - the ID photo (synthetic, marked SPECIMEN);
  - a national ID type that checks the CNP's control digit. This also fixes today's bug where about 1 in 10 valid
    CNPs pass Luhn and get labelled as card numbers (e.g. `2940314123428` → `<CARD_1>`);
  - the tests.
