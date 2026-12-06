# Shva-na experiment report

MAM-basics revision: `053cd9b6f5e83e39902bfe280f0887d824499680` (pinned: `053cd9b6f5e83e39902bfe280f0887d824499680`)

## Statistics

- Total first-line records: 719
- Unique records processed: 580
- Duplicate records reused: 139
- Matched records: 719 (of which 1 with spelling differences)
- Ambiguous records left untouched: 0
- Unmatched records left untouched: 0
- Words matched: 4427 / 4428
- Words with spelling differences: 1
- U+05C8 marks inserted (unique records): 1131
- MAM verses processed with applySds(): 2000
- Mark-level issues recorded: 0

## Per layout

- 226: 226/226 matched, 0 ambiguous, 0 unmatched, 399 U+05C8 in output
- 245: 245/245 matched, 0 ambiguous, 0 unmatched, 522 U+05C8 in output
- 248: 248/248 matched, 0 ambiguous, 0 unmatched, 514 U+05C8 in output

## Representative examples (layout 245)

### Book 1, page 1 (1:1:1)

Original: [["בְּרֵאשִׁ֖ית בָּרָ֣א אֱלֹהִ֑ים אֵ֥ת הַשָּׁמַ֖יִם וְאֵ֥ת הָאָֽרֶץ׃"]]

Annotated: [["בּ׈רֵאשִׁ֖ית בָּרָ֣א אֱלֹהִ֑ים אֵ֥ת הַשָּׁמַ֖יִם ו׈אֵ֥ת הָאָֽרֶץ׃"]]

- בְּרֵאשִׁ֖ית -> בּ׈רֵאשִׁ֖ית
  - ב U+05D1 ּ U+05BC ׈ U+05C8 ר U+05E8 ֵ U+05B5 א U+05D0 ש U+05E9 ׁ U+05C1 ִ U+05B4 ֖ U+0596 י U+05D9 ת U+05EA
- וְאֵ֥ת -> ו׈אֵ֥ת
  - ו U+05D5 ׈ U+05C8 א U+05D0 ֵ U+05B5 ֥ U+05A5 ת U+05EA

### Book 2, page 62 (2:2:6)

Original: [["וְנַעֲרֹתֶ֥יהָ הֹלְכֹ֖ת עַל־יַ֣ד הַיְאֹ֑ר וַתֵּ֤רֶא אֶת־הַתֵּבָה֙ בְּת֣וֹךְ"]]

Annotated: [["ו׈נַעֲרֹתֶ֥יהָ הֹל׈כֹ֖ת עַל־יַ֣ד הַיְאֹ֑ר וַתֵּ֤רֶא אֶת־הַתֵּבָה֙ בּ׈ת֣וֹךְ"]]

- וְנַעֲרֹתֶ֥יהָ -> ו׈נַעֲרֹתֶ֥יהָ
  - ו U+05D5 ׈ U+05C8 נ U+05E0 ַ U+05B7 ע U+05E2 ֲ U+05B2 ר U+05E8 ֹ U+05B9 ת U+05EA ֶ U+05B6 ֥ U+05A5 י U+05D9 ה U+05D4 ָ U+05B8
- הֹלְכֹ֖ת -> הֹל׈כֹ֖ת
  - ה U+05D4 ֹ U+05B9 ל U+05DC ׈ U+05C8 כ U+05DB ֹ U+05B9 ֖ U+0596 ת U+05EA
- בְּת֣וֹךְ -> בּ׈ת֣וֹךְ
  - ב U+05D1 ּ U+05BC ׈ U+05C8 ת U+05EA ֣ U+05A3 ו U+05D5 ֹ U+05B9 ך U+05DA ְ U+05B0

### Book 3, page 113 (3:2:8)

Original: [["וְהֵבֵאתָ֣ אֶת־הַמִּנְחָ֗ה אֲשֶׁ֧ר יֵעָשֶׂ֛ה מֵאֵ֖לֶּה לַיהֹוָ֑ה"]]

Annotated: [["ו׈הֵבֵאתָ֣ אֶת־הַמִּנְחָ֗ה אֲשֶׁ֧ר יֵעָשֶׂ֛ה מֵאֵ֖לֶּה לַיהֹוָ֑ה"]]

- וְהֵבֵאתָ֣ -> ו׈הֵבֵאתָ֣
  - ו U+05D5 ׈ U+05C8 ה U+05D4 ֵ U+05B5 ב U+05D1 ֵ U+05B5 א U+05D0 ת U+05EA ָ U+05B8 ֣ U+05A3

### Book 4, page 149 (4:1:17)

Original: [["וַיִּקַּ֥ח מֹשֶׁ֖ה וְאַהֲרֹ֑ן אֵ֚ת הָאֲנָשִׁ֣ים הָאֵ֔לֶּה אֲשֶׁ֥ר"]]

Annotated: [["וַיִּקַּ֥ח מֹשֶׁ֖ה ו׈אַהֲרֹ֑ן אֵ֚ת הָאֲנָשִׁ֣ים הָאֵ֔לֶּה אֲשֶׁ֥ר"]]

- וְאַהֲרֹ֑ן -> ו׈אַהֲרֹ֑ן
  - ו U+05D5 ׈ U+05C8 א U+05D0 ַ U+05B7 ה U+05D4 ֲ U+05B2 ר U+05E8 ֹ U+05B9 ֑ U+0591 ן U+05DF

### Book 5, page 201 (5:1:3)

Original: [["וַיְהִי֙ בְּאַרְבָּעִ֣ים שָׁנָ֔ה בְּעַשְׁתֵּֽי־עָשָׂ֥ר חֹ֖דֶשׁ בְּאֶחָ֣ד"]]

Annotated: [["וַיְהִי֙ בּ׈אַרְבָּעִ֣ים שָׁנָ֔ה בּ׈עַשְׁתֵּֽי־עָשָׂ֥ר חֹ֖דֶשׁ בּ׈אֶחָ֣ד"]]

- בְּאַרְבָּעִ֣ים -> בּ׈אַרְבָּעִ֣ים
  - ב U+05D1 ּ U+05BC ׈ U+05C8 א U+05D0 ַ U+05B7 ר U+05E8 ְ U+05B0 ב U+05D1 ּ U+05BC ָ U+05B8 ע U+05E2 ִ U+05B4 ֣ U+05A3 י U+05D9 ם U+05DD
- בְּעַשְׁתֵּֽי־עָשָׂ֥ר -> בּ׈עַשְׁתֵּֽי־עָשָׂ֥ר
  - ב U+05D1 ּ U+05BC ׈ U+05C8 ע U+05E2 ַ U+05B7 ש U+05E9 ׁ U+05C1 ְ U+05B0 ת U+05EA ּ U+05BC ֵ U+05B5 ֽ U+05BD י U+05D9 ־ U+05BE ע U+05E2 ָ U+05B8 ש U+05E9 ׂ U+05C2 ָ U+05B8 ֥ U+05A5 ר U+05E8
- בְּאֶחָ֣ד -> בּ׈אֶחָ֣ד
  - ב U+05D1 ּ U+05BC ׈ U+05C8 א U+05D0 ֶ U+05B6 ח U+05D7 ָ U+05B8 ֣ U+05A3 ד U+05D3

## Notes

- Match locations: 392 at the referenced verse start, 326 in the previous verse (normal when a page starts mid-verse), 0 inside the referenced verse, 4 in a more distant verse.
- Widened local matches (MAM versification differs, e.g. the Decalogue chapters): 4. Details in `report.json` under `widenedMatches`.
- When a letter-skeleton match occurs more than once, nikkud and taamim are used as a tie-breaker. This resolves 248 page 93 (Exodus 25:35) to the second occurrence, with U+05C8 on words 1, 3 and 6.
- The spelling difference is the ketiv/qere variant at 226 page 213 (Deuteronomy 22:27): the app writes the ketiv הַֽנַּעֲרָ֙, MAM the qere הַֽנַּעֲרָה֙. The word is intentionally left unchanged.
- `page_first_lines_rabbi.json` is an auxiliary reference copy, not an active app layout, and has no independent verse metadata; it was not processed.

