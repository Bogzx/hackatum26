# Demo Shop (fixture app, synthetic data)

Bundle `org.blindfold.fixture.shop`. Six made-up groceries with + and − buttons, a delivery form (full name,
phone, street and number, post code and city, each checked), a review screen and a done screen. Nothing is ordered
or paid. Item names are common words, so a chat message can name them and the masker lets them through. Golden
path 5 uses it: the seeded Jonas Weber message in Demo Chat asks for two milk, one bread and three eggs delivered
to his made-up address.

```bash
cd fixtures/shop
oniro-app sign      # writes local signing config into build-profile.json5; do not commit it
oniro-app build && oniro-app app install && oniro-app app launch
oniro-app test      # on-device tests of the cart and the delivery checks; needs a running emulator
```

The app keeps the current screen while it runs. Force-stop it to start again from the catalog:
`hdc shell aa force-stop org.blindfold.fixture.shop`.

Element ids: `shop_title`, `item_<id>`, `add_<id>`, `remove_<id>`, `qty_<id>` (ids: `milk`, `bread`, `eggs`,
`cheese`, `butter`, `coffee`), `cart_summary`, `continue_button`, `delivery_title`, `delivery_back`, `field_name`,
`field_phone`, `field_street`, `field_city`, `error_name`, `error_phone`, `error_street`, `error_city`,
`review_order_button`, `review_title`, `review_back`, `review_line_<id>`, `review_total`, `review_name`,
`review_phone`, `review_address`, `review_notice`, `place_order_button`, `done_title`, `done_summary`, `done_button`.
