# The sung syllables of the corpus

Generated 2026-12-27 from `/home/gsd/.cache/scratch/corpus-divisions.json`.

## The count

- 8814 metrical lines in 184 psalm versions.
- 8042 have a division; 772 do not.
- Of the 8042 lines whose metre is known, 7674 come to the number of syllables the metre asks for.

For comparison, the automatic splitters over the same lines:

| division | lines that come to the metre's count |
|---|---|
| v1 — the legacy splitter | 6556 of 8814 (74.4%) |
| v2 — the ported splitter | 6572 of 8814 (74.6%) |
| this division | 7674 of 8042 (95.4%) |

## The lines that do not come to the count

| syllables out | lines |
|---|---|
| 1 | 228 |
| 2 | 103 |
| 3 | 23 |
| 4 | 13 |
| 5 | 1 |

A line that is one syllable out is a line the model divided one way and could have divided another — the hand-setting shows the singers do that. A line that is two or more out is a line the corpus files under a metre its words do not make; no division can bring it to the count.

## The psalms with the most lines that miss

| psalm | lines that miss |
|---|---|
| 78 | 17 |
| 107 | 10 |
| 2 | 9 |
| 74 | 8 |
| 106 | 8 |
| 105 | 8 |
| 88 | 8 |
| 102 (Second Version, Recommended) | 7 |
| 89 | 7 |
| 69 | 7 |
| 25 (Second Version) | 7 |
| 6 (Second Version) | 7 |
| 104 | 6 |
| 68 | 6 |
| 135 | 6 |
| 77 | 6 |
| 103 | 6 |
| 111 | 5 |
| 97 | 5 |
| 149 | 4 |

## The words divided more than one way

265 of 3683 words were divided more than one way across the corpus. Most of that is the metre: a word is sung with fewer syllables in a line that must have fewer.

| word | the ways it was divided |
|---|---|
| sanctuary | `san-ctu-ar-y` × 4, `sanc-tu-ary` × 2, `sanc-tu-ar-y` × 1, `san-c-tu-ar-y` × 1, `sanct-u-ary` × 1, `san-ctu-ary` × 1 |
| iniquity | `in-iq-ui-ty` × 32, `i-niq-ui-ty` × 3, `in-i-qui-ty` × 1, `iniqui-ty` × 1, `in-iqui-ty` × 1 |
| redemption | `re-dem-ption` × 2, `red-emp-tion` × 2, `re-demp-tion` × 1, `redemp-tion` × 1 |
| tabernacle | `ta-bern-a-cle` × 2, `ta-ber-na-cle` × 1, `ta-ber-nacle` × 1, `tab-er-nac-le` × 1 |
| ever | `ev-er` × 82, `ever` × 8, `e-ver` × 6 |
| consumed | `con-sumed` × 2, `con-sum-ed` × 2, `con-su-med` × 1 |
| pleasure | `pleas-ure` × 8, `pleasure` × 4, `plea-sure` × 3 |
| consider | `con-sid-er` × 6, `con-sider` × 2, `con-si-der` × 1 |
| pieces | `pie-ces` × 11, `pieces` × 1, `piec-es` × 1 |
| righteous | `right-eous` × 37, `right-e-ous` × 5, `righteous` × 2 |
| never | `nev-er` × 16, `ne-ver` × 14, `never` × 6 |
| together | `to-geth-er` × 14, `to-ge-ther` × 1, `to-gether` × 1 |
| salvation | `sal-va-tion` × 38, `sal-va-ti-on` × 7, `sal-vation` × 1 |
| meditation | `med-i-ta-tion` × 3, `me-di-ta-tion` × 1, `me-di-ta-ti-on` × 1 |
| isr'el | `is-rel` × 12, `isr-el` × 5, `isrel` × 1 |
| delivered | `de-liv-ered` × 2, `de-li-ver-ed` × 2, `de-liv-er-ed` × 1 |
| cover | `cov-er` × 5, `cover` × 1, `co-ver` × 1 |
| prayer | `pray-er` × 9, `pra-yer` × 1, `prayer` × 1 |
| brother | `bro-ther` × 2, `brother` × 1, `broth-er` × 1 |
| altogether | `al-to-geth-er` × 4, `al-tog-eth-er` × 1, `al-to-ge-ther` × 1 |
| testimonies | `test-i-mo-nies` × 15, `tes-ti-mo-nies` × 2, `tes-ti-monies` × 1 |
| redeemed | `re-deemed` × 1, `re-deem-ed` × 1, `redeemed` × 1 |
| anointed | `a-noint-ed` × 10, `an-oint-ed` × 1, `a-noin-ted` × 1 |
| caused | `caus-ed` × 3, `caused` × 2, `ca-used` × 1 |
| measure | `meas-ure` × 3, `mea-sure` × 2, `measure` × 1 |
| ephraim | `e-phraim` × 1, `eph-raim` × 1, `eph-ra-im` × 1 |
| triumph | `tri-umph` × 8, `triumph` × 2, `trium-ph` × 1 |
| tabernacles | `tab-er-na-cles` × 3, `tab-er-nacles` × 1, `ta-ber-na-cles` × 1 |
| continually | `con-tin-u-ally` × 10, `con-tin-u-al-ly` × 7, `con-tin-ual-ly` × 2 |
| desolate | `des-o-late` × 2, `de-sol-ate` × 1, `de-so-late` × 1 |
| fathers | `fa-thers` × 10, `fath-ers` × 1, `fathers` × 1 |
| isr'el's | `isrels` × 5, `is-rels` × 5, `isr-els` × 3 |
| chariots | `cha-ri-ots` × 1, `char-iots` × 1, `chari-ots` × 1 |
| quicken | `quic-ken` × 5, `quick-en` × 4, `qui-cken` × 1 |
| jerusalem | `je-ru-sa-lem` × 8, `jer-u-sa-lem` × 3, `jerusalem` × 2 |
| river | `river` × 1, `riv-er` × 1, `ri-ver` × 1 |
| our | `our` × 164, `o-ur` × 1 |
| generations | `gen-er-a-tions` × 12, `gen-er-a-ti-ons` × 1 |
| destruction | `de-struc-tion` × 4, `de-struc-ti-on` × 2 |
| appear | `ap-pear` × 12, `a-ppear` × 4 |
| more | `more` × 46, `mo-re` × 1 |
| ev'n | `evn` × 90, `e-vn` × 1 |
| fade | `fade` × 3, `fa-de` × 1 |
| iniquities | `in-iq-ui-ties` × 9, `in-i-qui-ties` × 1 |
| presence | `pre-sence` × 8, `pres-ence` × 7 |
| early | `ear-ly` × 5, `ea-rly` × 2 |
| satisfy | `sat-is-fy` × 8, `sa-tis-fy` × 1 |
| have | `have` × 198, `ha-ve` × 2 |
| their | `their` × 324, `the-ir` × 3 |
| children | `chil-dren` × 21, `child-ren` × 2 |
| upon | `up-on` × 62, `u-pon` × 59 |
| handyworks | `hand-y-works` × 2, `han-dy-works` × 1 |
| pray'r | `prayr` × 18, `pray-r` × 1 |
| calamity | `cal-am-i-ty` × 1, `cal-a-mi-ty` × 1 |
| answer | `an-swer` × 12, `ans-wer` × 5 |
| very | `ver-y` × 30, `ve-ry` × 6 |
| within | `with-in` × 62, `wi-thin` × 2 |
| grievous | `griev-ous` × 2, `grie-vous` × 1 |
| wilderness | `wil-der-ness` × 12, `wild-er-ness` × 1 |
| desert | `des-ert` × 9, `de-sert` × 1 |

…and 205 more.

## The lines with no division

772 lines have no division and fall back to the automatic splitter.

| psalm | line |
|---|---|
| 90 | Ev'n thou from everlasting art |
| 90 | to everlasting God. |
| 102 (Second Version, Recommended) | My strength he weaken'd in the way, |
| 102 (Second Version, Recommended) | In mid-time of my days, I said: |
| 102 (Second Version, Recommended) | Thy years throughout all ages last |
| 102 (Second Version, Recommended) | Of old thou hast established |
| 102 (Second Version, Recommended) | The earth's foundation firm and fast: |
| 102 (Second Version, Recommended) | Thy mighty hands the heav'ns have made. |
| 102 (Second Version, Recommended) | They perish shall, as garments do, |
| 102 (Second Version, Recommended) | But thou shalt evermore endure; |
| 102 (Second Version, Recommended) | As vestures, thou shalt change them so; |
| 102 (Second Version, Recommended) | But from all changes thou art free; |
| 102 (Second Version, Recommended) | Thy endless years do last for aye |
| 102 (Second Version, Recommended) | Thy servants, and their seed who be, |
| 102 (Second Version, Recommended) | Establish'd shall before thee stay. |
| 8 | How excellent in all the earth, |
| 37 | For him who, prosp'ring in his way, |
| 55 | Sore pain'd within me is my heart: |
| 55 | o'erwhelmed me withal. |
| 55 | and do their tongues divide; |
| 55 | For in the city violence |
| 55 | and strife I have espy'd. |
| 55 | They day and night upon the walls |
| 55 | do go about it round: |
| 55 | There mischief is, and sorrow there |
| 55 | Abundant wickedness there is |
| 55 | within her inward part; |
| 55 | And from her streets deceitfulness |
| 55 | and guile do not depart. |
| 55 | He was no foe that me reproach'd, |
| 55 | then that endure I could; |
| 55 | Nor hater that did 'gainst me boast, |
| 55 | in justice shalt o'erthrow, |
| 104 | But at the voice of thy rebuke |
| 104 | they fled, and would not stay; |
| 104 | They at thy thunder's dreadful voice |
| 104 | did haste them fast away. |
| 104 | They by the mountains do ascend, |
| 104 | and by the valley-ground |
| 104 | Descend, unto that very place |
| 104 | which thou for them didst found. |
| 104 | Thou hast a bound unto them set, |
| 104 | that they may not pass over, |
| 104 | That they do not return again |
| 104 | the face of earth to cover. |
| 104 | He to the valleys sends the springs, |
| 104 | which run among the hills: |
| 104 | They to all beasts of field give drink, |
| 104 | Thine hand thou open'st lib'rally, |
| 104 | Thy quick'ning spirit thou send'st forth, |
| 56 | He me oppresseth, while he doth |
| 143 (First Version) | Revive and quicken me, O Lord, |
| 35 | and let it slipp'ry prove; |
| 35 | And let the angel of the Lord |
| 35 | in his salvation be: |
| 35 | And where much people gather'd are |
| 31 | My times are wholly in thine hand: |
| 13 | of death me overtake: |
| 13 | Lest that mine enemy should say, |
| 13 | Against him I prevail'd; |
| 13 | And those that trouble me rejoice, |
| 13 | But I have all my confidence |
| 13 | thy mercy set upon; |
| 13 | My heart within me shall rejoice |
| 13 | in thy salvation. |
| 13 | I will unto the Lord my God |
| 13 | sing praises cheerfully, |
| 13 | Because he hath his bounty shown |
| 13 | to me abundantly. |
| 3 | O Lord, how are my foes increas'd? |
| 3 | against me many rise. |
| 3 | Many say of my soul, For him |
| 3 | in God no succour lies. |
| 3 | Yet thou my shield and glory art, |
| 3 | th' uplifter of mine head. |
| 3 | I cry'd, and, from his holy hill, |
| 3 | the Lord me answer made. |
| 3 | for God sustained me. |
| 3 | I will not fear though thousands ten |
| 3 | set round against me be. |

…and 692 more.

## Psalm 1 against the operator's hand-setting

23 of 24 lines are the hand-setting's own. The rest are:

| line | the hand-setting | this division | syllables |
|---|---|---|---|
| 19 | `Nor in th' as-sembly of the just` | `Nor in  as-sem-bly of the just` | 8 of 8 |
