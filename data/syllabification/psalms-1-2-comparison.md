# The three divisions, side by side

Generated 2026-12-27 from the local corpus, against the model's division of
Psalms 1 and 2 (`scripts/llm-syllabify.ts`).

- **v1** — the legacy splitter, applied twice: what the site drew before the port.
- **v2** — the metrical splitter ported from open-1650.
- **LLM** — the model's division, kept per line in `psalm_line_syllables`.

A ✓ means the line has the number of syllables its metre asks for; a ✗ and a
number means it has that many instead. The Psalm 1 rows carry the operator's own
hand-setting underneath the words.


### Psalm 1 — CM (8.6.8.6)

| # | the words | v1 (legacy) | v2 (ported) | LLM |
|---|---|---|---|---|
| 1 | That man hath perfect blessedness,<br>`That man hath per-fect bless-ed-ness,` | `That man hath per- fect bles- sed- ness,` ✓ | `That man hath per- fect bless- ed- ness,` ✓ | `That man hath per-fect bless-ed-ness,` ✓ |
| 2 | who walketh not astray<br>`who wal-keth not a-stray` | `who wal- keth not as- tray` ✓ | `who wal- keth not as- tray` ✓ | `who wal-keth not a-stray` ✓ |
| 3 | In counsel of ungodly men,<br>`In coun-sel of un-god-ly men,` | `In coun- sel of un- god- ly men,` ✓ | `In coun- sel of un- god- ly men,` ✓ | `In coun-sel of un-god-ly men,` ✓ |
| 4 | nor stands in sinners' way,<br>`nor stands in si-nners' way,` | `nor stands in sin- ners' way,` ✓ | `nor stands in sin- ners' way,` ✓ | `nor stands in si-nners' way,` ✓ |
| 5 | Nor sitteth in the scorner's chair:<br>`Nor si-tteth in the scor-ner's chair:` | `Nor sit- teth in the scor- ner's chair:` ✓ | `Nor sit- teth in the scor- ner's chair:` ✓ | `Nor si-tteth in the scor-ner's chair:` ✓ |
| 6 | But placeth his delight<br>`But pla-ceth his de-light` | `But pla- ceth his de- light` ✓ | `But pla- ceth his de- light` ✓ | `But pla-ceth his de-light` ✓ |
| 7 | Upon God's law, and meditates<br>`U-pon God's law, and me-di-tates` | `Up- on God's law, and me- di- ta- tes` ✗8 | `Up- on God's law, and me- di- ta- tes` ✗8 | `U-pon God's law, and me-di-tates` ✓ |
| 8 | on his law day and night.<br>`on his law day and night.` | `on his law day and night.` ✓ | `on his law day and night.` ✓ | `on his law day and night.` ✓ |
| 9 | He shall be like a tree that grows<br>`He shall be like a tree that grows` | `He shall be like a tree that grows` ✓ | `He shall be like a tree that grows` ✓ | `He shall be like a tree that grows` ✓ |
| 10 | near planted by a river,<br>`near plan-ted by a river,` | `near plan- ted by a river,` ✓ | `near plan- ted by a river,` ✓ | `near plan-ted by a river,` ✓ |
| 11 | Which in his season yields his fruit,<br>`Which in his sea-son yields his fruit,` | `Which in his sea- son yields his fru- it,` ✗8 | `Which in his sea- son yields his fru- it,` ✗8 | `Which in his sea-son yields his fruit,` ✓ |
| 12 | and his leaf fadeth never:<br>`and his leaf fa-deth never:` | `and his leaf fade- eth ne- ver:` ✗6 | `and his leaf fade- eth ne- ver:` ✗6 | `and his leaf fa-deth never:` ✓ |
| 13 | And all he doth shall prosper well<br>`And all he doth shall pros-per well` | `And all he doth shall pros- per well` ✓ | `And all he doth shall pros- per well` ✓ | `And all he doth shall pros-per well` ✓ |
| 14 | The wicked are not so;<br>`The wi-cked are not so;` | `The wic- ked are not so;` ✓ | `The wic- ked are not so;` ✓ | `The wi-cked are not so;` ✓ |
| 15 | But like they are unto the chaff,<br>`But like they are un-to the chaff,` | `But like they are un- to the chaff,` ✓ | `But like they are un- to the chaff,` ✓ | `But like they are un-to the chaff,` ✓ |
| 16 | which wind drives to and fro.<br>`which wind drives to and fro.` | `which wind dri- ves to and fro.` ✗6 | `which wind dri- ves to and fro.` ✗6 | `which wind drives to and fro.` ✓ |
| 17 | In judgment therefore shall not stand<br>`In judg-ment there-fore shall not stand` | `In jud- gment there- fore shall not stand` ✓ | `In jud- gment there- fore shall not stand` ✓ | `In judg-ment there-fore shall not stand` ✓ |
| 18 | such as ungodly are;<br>`such as un-god-ly are;` | `such as un- god- ly are;` ✓ | `such as un- god- ly are;` ✓ | `such as un-god-ly are;` ✓ |
| 19 | Nor in th' assembly of the just<br>`Nor in th' as-sembly of the just` | `Nor in as- sem- bly of the just` ✓ | `Nor in as- sem- bly of the just` ✓ | `Nor in th' as-sem-bly of the just` ✓ |
| 20 | shall wicked men appear.<br>`shall wi-cked men a-ppear.` | `shall wic- ked men ap- pear.` ✓ | `shall wic- ked men ap- pear.` ✓ | `shall wi-cked men a-ppear.` ✓ |
| 21 | For why? the way of godly men<br>`For why? the way of god-ly men` | `For why? the way of god- ly men` ✓ | `For why? the way of god- ly men` ✓ | `For why? the way of god-ly men` ✓ |
| 22 | unto the Lord is known:<br>`un-to the Lord is known:` | `un- to the Lord is known:` ✓ | `un- to the Lord is known:` ✓ | `un-to the Lord is known:` ✓ |
| 23 | Whereas the way of wicked men<br>`Where-as the way of wi-cked men` | `Whereas the way of wic- ked men` ✗8 | `Whereas the way of wic- ked men` ✗8 | `Where-as the way of wi-cked men` ✓ |
| 24 | shall quite be overthrown.<br>`shall quite be o-ver-thrown.` | `shall qu- i- te be over- thrown.` ✗6 | `shall qu- i- te be over- thrown.` ✗6 | `shall quite be o-ver-thrown.` ✓ |

### Psalm 2 — CM (8.6.8.6)

| # | the words | v1 (legacy) | v2 (ported) | LLM |
|---|---|---|---|---|
| 1 | Why rage the heathen? and vain things | `Why rage the hea- then? and vain things` ✓ | `Why rage the hea- then? and vain things` ✓ | `Why rage the hea-then? and vain things` ✓ |
| 2 | why do the people mind? | `why do the pe- o- ple mind?` ✗6 | `why do the pe- o- ple mind?` ✗6 | `why do the peo-ple mind?` ✓ |
| 3 | Kings of the earth do set themselves, | `Kings of the earth do set them- sel- ves,` ✗8 | `Kings of the earth do set them- sel- ves,` ✗8 | `Kings of the earth do set them-selves,` ✓ |
| 4 | and princes are combin'd, | `and prin- ces are com- bin'd,` ✓ | `and prin- ces are com- bin'd,` ✓ | `and prin-ces are com-bin'd,` ✓ |
| 5 | To plot against the Lord, and his | `To plot a- gainst the Lord, and his` ✓ | `To plot a- gainst the Lord, and his` ✓ | `To plot a-gainst the Lord, and his` ✓ |
| 6 | Anointed, saying thus, | `A- noin- ted, saying thus,` ✗6 | `A- noin- ted, saying thus,` ✗6 | `A-noint-ed, say-ing thus,` ✓ |
| 7 | Let us asunder break their bands, | `Let us a- sun- der break their bands,` ✓ | `Let us a- sun- der break their bands,` ✓ | `Let us a-sun-der break their bands,` ✓ |
| 8 | and cast their cords from us. | `and cast their cords from us.` ✓ | `and cast their cords from us.` ✓ | `and cast their cords from us.` ✓ |
| 9 | He that in heaven sits shall laugh; | `He that in heaven sits shall laugh;` ✗8 | `He that in heaven sits shall laugh;` ✗8 | `He that in hea-ven sits shall laugh;` ✓ |
| 10 | the Lord shall scorn them all. | `the Lord shall scorn them all.` ✓ | `the Lord shall scorn them all.` ✓ | `the Lord shall scorn them all.` ✓ |
| 11 | Then shall he speak to them in wrath, | `Then shall he speak to them in wrath,` ✓ | `Then shall he speak to them in wrath,` ✓ | `Then shall he speak to them in wrath,` ✓ |
| 12 | in rage he vex them shall. | `in rage he vex them shall.` ✓ | `in rage he vex them shall.` ✓ | `in rage he vex them shall.` ✓ |
| 13 | Yet, notwithstanding, | `Yet, not- wit- hstan- ding,` ✗8 | `Yet, not- wit- hstan- ding,` ✗8 | `Yet, not-with-stand-ing,` ✗8 |
| 14 | I have him to be my King appointed; | `I have him to be my King ap- poin- ted;` ✗6 | `I have him to be my King ap- poin- ted;` ✗6 | `I have him to be my King ap-point-ed;` ✗6 |
| 15 | And over Sion, my holy hill, | `And o- ver Sion, my ho- ly hill,` ✓ | `And o- ver Sion, my ho- ly hill,` ✓ | `And o-ver Sion, my ho-ly hill,` ✓ |
| 16 | I have him King anointed. | `I have him King a- noin- ted.` ✗6 | `I have him King a- noin- ted.` ✗6 | `I have him King a-noint-ed.` ✗6 |
| 17 | The sure decree I will declare: | `The sure dec- ree I will dec- lare:` ✓ | `The sure dec- ree I will dec- lare:` ✓ | `The sure de-cree I will de-clare:` ✓ |
| 18 | The Lord hath said to me, | `The Lord hath said to me,` ✓ | `The Lord hath said to me,` ✓ | `The Lord hath said to me,` ✓ |
| 19 | Thou art mine only Son; | `Thou art mine on- ly Son;` ✗8 | `Thou art mine on- ly Son;` ✗8 | `Thou art mine on-ly Son;` ✗8 |
| 20 | this day I have begotten thee. | `this day I have be- got- ten thee.` ✗6 | `this day I have be- got- ten thee.` ✗6 | `this day I have be-got-ten thee.` ✗6 |
| 21 | Ask of me, and for heritage | `Ask of me, and for he- ri- tage` ✓ | `Ask of me, and for he- ri- tage` ✓ | `Ask of me, and for her-i-tage` ✓ |
| 22 | the heathen I'll make thine; | `the hea- then I'll make thine;` ✓ | `the hea- then I'll make thine;` ✓ | `the heath-en I'll make thine;` ✓ |
| 23 | And, for possession, I to thee | `And, for pos- ses- sion, I to thee` ✓ | `And, for pos- ses- sion, I to thee` ✓ | `And, for pos-ses-sion, I to thee` ✓ |
| 24 | will give earth's utmost line. | `will give earth's ut- most line.` ✓ | `will give earth's ut- most line.` ✓ | `will give earth's ut-most line.` ✓ |
| 25 | Thou shalt, as with a weighty rod | `Thou shalt, as with a weig- hty rod` ✓ | `Thou shalt, as with a weig- hty rod` ✓ | `Thou shalt, as with a weigh-ty rod` ✓ |
| 26 | of iron, break them all; | `of i- ron, break them all;` ✓ | `of i- ron, break them all;` ✓ | `of i-ron, break them all;` ✓ |
| 27 | And, as a potter's sherd, thou shalt | `And, as a pot- ter's sherd, thou shalt` ✓ | `And, as a pot- ter's sherd, thou shalt` ✓ | `And, as a pot-ter's sherd, thou shalt` ✓ |
| 28 | them dash in pieces small. | `them dash in pieces small.` ✗6 | `them dash in pieces small.` ✗6 | `them dash in pie-ces small.` ✓ |
| 29 | Now therefore, kings, be wise; | `Now there- fore, kings, be wise;` ✗8 | `Now there- fore, kings, be wise;` ✗8 | `Now there-fore, kings, be wise;` ✗8 |
| 30 | be taught, ye judges of the earth: | `be taught, ye jud- ges of the earth:` ✗6 | `be taught, ye jud- ges of the earth:` ✗6 | `be taught, ye judg-es of the earth:` ✗6 |
| 31 | Serve God in fear, and see that | `Serve God in fear, and see that` ✗8 | `Serve God in fear, and see that` ✗8 | `Serve God in fear, and see that` ✗8 |
| 32 | ye join trembling with your mirth. | `ye join trem- bling with your mirth.` ✗6 | `ye join trem- bling with your mirth.` ✗6 | `ye join trembling with your mirth.` ✓ |
| 33 | Kiss ye the Son, lest in his ire | `Kiss ye the Son, lest in his ire` ✓ | `Kiss ye the Son, lest in his ire` ✓ | `Kiss ye the Son, lest in his ire` ✓ |
| 34 | ye perish from the way, | `ye pe- rish from the way,` ✓ | `ye pe- rish from the way,` ✓ | `ye per-ish from the way,` ✓ |
| 35 | If once his wrath begin to burn: | `If on- ce his wrath be- gin to burn:` ✗8 | `If on- ce his wrath be- gin to burn:` ✗8 | `If once his wrath be-gin to burn:` ✓ |
| 36 | bless'd all that on him stay. | `bless'd all that on him stay.` ✓ | `bless'd all that on him stay.` ✓ | `bless'd all that on him stay.` ✓ |

Of 60 lines: v1 fits the metre on 39, v2 on 39, the LLM on 52.
