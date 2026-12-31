# Roadmap: every parish in the US

Requested by the owner on 2026-12-30 (`docs/owner-requests/2026-12-30.md`). It continues Phase 14 of [`ROADMAP.md`](ROADMAP.md), whose ground rules apply to every step: read by hand and free of charge.

**Goal:** every Catholic parish in the 50 states, Washington, DC and the US Virgin Islands has a row in the Mass and confession times table. It shows the parish’s weekly times wherever we may read them, and otherwise a link to the parish and why there are none.

Until an area is read, Find a Parish already covers it: it lists the churches on OpenStreetMap across the country and tries to read each one’s website automatically.

## The size of it

| Phase | Area                                          | Parishes   | Left to read | Pull requests  |
| ----- | --------------------------------------------- | ---------- | ------------ | -------------- |
| 14    | Ohio                                          | 728        | 0            | 0              |
| 16    | Ohio’s neighbors                              | 2,230      | 501          | 2              |
| 17    | The rest of the Midwest                       | 2,940      | 2,940        | 10             |
| 18    | The Northeast                                 | 3,113      | 3,113        | 15             |
| 19    | The South                                     | 2,051      | 2,051        | 12             |
| 20    | Texas and the Plains                          | 2,295      | 2,295        | 8              |
| 21    | The West                                      | 2,502      | 2,502        | 16             |
| 22    | Eastern Catholic churches and the Ordinariate | 698        | 698          | 2              |
|       | **Total**                                     | **16,557** | **14,100**   | **65 at most** |

- **Where the numbers come from:** each diocese’s page on [Catholic-Hierarchy](https://www.catholic-hierarchy.org/country/dus.html), mostly for 2023, looked up on 2026-12-30. They are for planning only, and a few may be off (Dodge City’s 18 looks low). Parishes merge every year, so each diocese’s own list of churches is what counts when its turn comes.
- **A pull request holds up to about 400 parishes**, usually a whole state. Larger states are split by diocese, and small neighbors can share one, so there may be fewer than 65.
- **Pace so far:** 55 to 100 churches an hour, with the tests, over Units 113–131. The 15,500 or so churches left would take Claude about 160 to 300 hours of work, plus the waits for GitHub’s tests.
- **What to expect:** 71% of the 1,560 churches listed so far have times. For most of the others, the parish’s website refuses automated visits or doesn’t open. Those stay listed with a link unless a member sends the times in.

## Phase 15 — Groundwork for the whole country

This came after Indiana, Kentucky and West Virginia, and before Michigan and Pennsylvania. The owner approved one plan for all of it on 2026-12-31.

The times page used to send every church to the visitor’s browser: 163 KB for 1,560 churches would have become about 2 MB for the whole country.

- [x] **Unit 132 — The reading tools, in the repo.** (M)
  - `scripts/times/` holds them: visit each parish’s site slowly and only where it allows, build the entries, place each church on the map, match it to OpenStreetMap, and look for every saved time again on its source page. `.claude/rules/parish-times.md` says how to use them. A person or Claude still reads every time; no script picks one out.
- [x] **Unit 133 — A page for each state.** (L)
  - `/parishes/times` is the place to choose a state, and the table is on `/parishes/times/ohio` and the pages for Indiana, Kentucky and West Virginia. One data file per diocese replaced `data/parishTimes.json`, and the finder, My Parish and `/contribute` open only the files they need. Old links still work.
  - The page says which states are ready and sends everyone else to Find a Parish.
  - No page is over 200 KB to download. Ohio is 87 KB for 750 churches, so the largest states should stay under the limit too.
- [x] **Unit 134 — “Near me” across state lines.** (M)
  - Someone in Cincinnati still sees Kentucky and Indiana. The browser works out which dioceses are close and loads only those. The location still never leaves the browser.
- [x] **Unit 135 — Checking times again.** (L)
  - `scripts/times/check.ts` visits each saved source page and lists only the churches whose times are no longer there, so only those are read again by hand. Reading everything again twice a year, as now, isn’t possible for 16,000 churches.
  - **Run on all of Ohio** on 2026-12-31: of 536 churches with times, 495 were as saved, 32 were listed to read again and 9 had a page that didn’t open. Nine of the churches it passed were read again by hand, and all were right. None of the listed pages that could be read showed a changed time: they keep times in a picture, a PDF or a calendar, or word them another way.

## Phases 14 and 16–22 — Area by area

Nearest first: Ohio’s neighbors, then the rest of the country one region at a time. A diocese that crosses a state line is listed under the state of its cathedral. Each pull request takes the next unit number in `ROADMAP.md`, and its state’s “Left to read” goes down when it merges.

### Phase 14 — Ohio

Done.

| State | Dioceses and their parishes                                                            | Parishes | Left to read | Pull requests |
| ----- | -------------------------------------------------------------------------------------- | -------- | ------------ | ------------- |
| Ohio  | Cincinnati 209, Cleveland 185, Toledo 122, Youngstown 84, Columbus 78, Steubenville 50 | 728      | 0            | 0             |

### Phase 16 — Ohio’s neighbors

Indiana, Kentucky, West Virginia, Michigan and western Pennsylvania (Pittsburgh, Greensburg, Erie and Altoona-Johnstown) are already read. Read the Archdiocese of Detroit again after its changes: its parishes are being regrouped [from July 2027 to July 2028](https://www.cbsnews.com/amp/detroit/news/archdiocese-of-detroit-restructure-mass-priests-parishes).

| State         | Dioceses and their parishes                                                                                               | Parishes | Left to read | Pull requests |
| ------------- | ------------------------------------------------------------------------------------------------------------------------- | -------- | ------------ | ------------- |
| Indiana       | Indianapolis 126, Fort Wayne-South Bend 81, Lafayette 61, Gary 59, Evansville 45                                          | 372      | 0            | 0             |
| Kentucky      | Louisville 110, Owensboro 78, Lexington 59, Covington 48                                                                  | 295      | 0            | 0             |
| West Virginia | Wheeling-Charleston 92                                                                                                    | 92       | 0            | 0             |
| Michigan      | Detroit 214, Grand Rapids 80, Gaylord 75, Marquette 73, Lansing 72, Saginaw 56, Kalamazoo 46                              | 616      | 0            | 0             |
| Pennsylvania  | Philadelphia 214, Scranton 114, Pittsburgh 107, Erie 94, Harrisburg 93, Allentown 80, Greensburg 78, Altoona-Johnstown 75 | 855      | 501          | 2             |

### Phase 17 — The rest of the Midwest

Check Saint Cloud’s list again when its turn comes: it plans to go from 131 parishes to about 50, [slowed by appeals](https://mprnews.org/story/2026/12/24/st-cloud-dioceses-plan-to-merge-catholic-parishes-close-churches-slowed-by-appeals).

| State     | Dioceses and their parishes                                                                               | Parishes | Left to read | Pull requests |
| --------- | --------------------------------------------------------------------------------------------------------- | -------- | ------------ | ------------- |
| Illinois  | Chicago 221, Peoria 157, Springfield 129, Joliet 118, Rockford 105, Belleville 100                        | 830      | 830          | 3             |
| Wisconsin | Milwaukee 189, La Crosse 157, Green Bay 156, Superior 103, Madison 102                                    | 707      | 707          | 2             |
| Minnesota | Saint Paul and Minneapolis 185, Saint Cloud 131, Winona-Rochester 98, Duluth 70, Crookston 66, New Ulm 59 | 609      | 609          | 2             |
| Iowa      | Dubuque 165, Des Moines 80, Davenport 74, Sioux City 53                                                   | 372      | 372          | 1             |
| Missouri  | Saint Louis 178, Jefferson City 92, Kansas City-Saint Joseph 86, Springfield-Cape Girardeau 66            | 422      | 422          | 2             |

### Phase 18 — The Northeast

The Archdiocese of Washington also covers five counties of Maryland, and Wilmington covers Maryland’s Eastern Shore.

| State          | Dioceses and their parishes                                                                                          | Parishes | Left to read | Pull requests |
| -------------- | -------------------------------------------------------------------------------------------------------------------- | -------- | ------------ | ------------- |
| New York       | New York 287, Brooklyn 176, Buffalo 160, Rockville Centre 132, Albany 126, Syracuse 115, Rochester 86, Ogdensburg 80 | 1,162    | 1,162        | 3             |
| New Jersey     | Newark 212, Paterson 107, Trenton 97, Metuchen 90, Camden 62                                                         | 568      | 568          | 2             |
| Connecticut    | Hartford 114, Bridgeport 73, Norwich 51                                                                              | 238      | 238          | 1             |
| Massachusetts  | Boston 253, Worcester 91, Springfield 76, Fall River 70                                                              | 490      | 490          | 2             |
| Rhode Island   | Providence 121                                                                                                       | 121      | 121          | 1             |
| New Hampshire  | Manchester 88                                                                                                        | 88       | 88           | 1             |
| Vermont        | Burlington 66                                                                                                        | 66       | 66           | 1             |
| Maine          | Portland 48                                                                                                          | 48       | 48           | 1             |
| Maryland       | Baltimore 137                                                                                                        | 137      | 137          | 1             |
| Washington, DC | Washington 139                                                                                                       | 139      | 139          | 1             |
| Delaware       | Wilmington 56                                                                                                        | 56       | 56           | 1             |

### Phase 19 — The South

| State          | Dioceses and their parishes                                                                                        | Parishes | Left to read | Pull requests |
| -------------- | ------------------------------------------------------------------------------------------------------------------ | -------- | ------------ | ------------- |
| Virginia       | Richmond 138, Arlington 70                                                                                         | 208      | 208          | 1             |
| North Carolina | Raleigh 81, Charlotte 76                                                                                           | 157      | 157          | 1             |
| South Carolina | Charleston 94                                                                                                      | 94       | 94           | 1             |
| Georgia        | Atlanta 93, Savannah 57                                                                                            | 150      | 150          | 1             |
| Florida        | Miami 108, Orlando 80, Saint Petersburg 75, Pensacola-Tallahassee 63, Venice 61, Saint Augustine 54, Palm Beach 50 | 491      | 491          | 2             |
| Tennessee      | Nashville 53, Knoxville 50, Memphis 46                                                                             | 149      | 149          | 1             |
| Alabama        | Mobile 76, Birmingham 71                                                                                           | 147      | 147          | 1             |
| Mississippi    | Jackson 72, Biloxi 43                                                                                              | 115      | 115          | 1             |
| Louisiana      | Lafayette 122, New Orleans 112, Baton Rouge 64, Alexandria 50, Houma-Thibodaux 39, Lake Charles 37, Shreveport 25  | 449      | 449          | 2             |
| Arkansas       | Little Rock 91                                                                                                     | 91       | 91           | 1             |

### Phase 20 — Texas and the Plains

| State        | Dioceses and their parishes                                                                                                                                                                                        | Parishes | Left to read | Pull requests |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------- | ------------ | ------------- |
| Texas        | San Antonio 170, Galveston-Houston 146, Austin 102, Fort Worth 92, Brownsville 72, Corpus Christi 69, Dallas 69, Victoria 63, Lubbock 61, El Paso 58, Tyler 53, Beaumont 48, San Angelo 45, Amarillo 38, Laredo 32 | 1,118    | 1,118        | 3             |
| Oklahoma     | Tulsa 78, Oklahoma City 63                                                                                                                                                                                         | 141      | 141          | 1             |
| Kansas       | Kansas City 107, Wichita 90, Salina 85, Dodge City 18                                                                                                                                                              | 300      | 300          | 1             |
| Nebraska     | Lincoln 134, Omaha 122, Grand Island 67                                                                                                                                                                            | 323      | 323          | 1             |
| South Dakota | Sioux Falls 119, Rapid City 72                                                                                                                                                                                     | 191      | 191          | 1             |
| North Dakota | Fargo 129, Bismarck 93                                                                                                                                                                                             | 222      | 222          | 1             |

### Phase 21 — The West

| State             | Dioceses and their parishes                                                                                                                                                | Parishes | Left to read | Pull requests |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ------------ | ------------- |
| California        | Los Angeles 288, Sacramento 102, San Diego 96, San Bernardino 92, Fresno 87, Oakland 85, San Francisco 78, Orange 57, San Jose 49, Monterey 46, Santa Rosa 40, Stockton 35 | 1,055    | 1,055        | 3             |
| Arizona           | Phoenix 94, Tucson 77                                                                                                                                                      | 171      | 171          | 1             |
| New Mexico        | Santa Fe 93, Gallup 52, Las Cruces 46                                                                                                                                      | 191      | 191          | 1             |
| Nevada            | Las Vegas 30, Reno 28                                                                                                                                                      | 58       | 58           | 1             |
| Utah              | Salt Lake City 48                                                                                                                                                          | 48       | 48           | 1             |
| Colorado          | Denver 124, Pueblo 52, Colorado Springs 39                                                                                                                                 | 215      | 215          | 1             |
| Wyoming           | Cheyenne 36                                                                                                                                                                | 36       | 36           | 1             |
| Montana           | Helena 59, Great Falls-Billings 50                                                                                                                                         | 109      | 109          | 1             |
| Idaho             | Boise City 50                                                                                                                                                              | 50       | 50           | 1             |
| Oregon            | Portland 125, Baker 36                                                                                                                                                     | 161      | 161          | 1             |
| Washington        | Seattle 136, Spokane 80, Yakima 40                                                                                                                                         | 256      | 256          | 1             |
| Alaska            | Fairbanks 46, Anchorage-Juneau 32                                                                                                                                          | 78       | 78           | 1             |
| Hawaii            | Honolulu 66                                                                                                                                                                | 66       | 66           | 1             |
| US Virgin Islands | Saint Thomas 8                                                                                                                                                             | 8        | 8            | 1             |

### Phase 22 — Eastern Catholic churches and the Ordinariate

They are in full communion with Rome, but belong to their own dioceses, which cross many states, so the state lists above leave them out. Their 18 dioceses (Byzantine, Ukrainian, Maronite, Melkite, Chaldean, Syro-Malabar and others) have 658 parishes, and the Ordinariate of the Chair of Saint Peter has 40: up to 2 pull requests. Each is shown under its state, with its church named (“Maronite”, for example).

## How each area is done

1. **List the churches** from the diocese’s own list, with the churches that share a parish on their own rows. Leave out those that are closed, and check for mergers under way.
2. **Read each parish’s website** by hand, as `.claude/rules/parish-times.md` says: the regular weekly times, the page and the day. Never MassTimes.org, another directory, or a site that refuses automated visits.
3. **Place each church** on the map and match it to OpenStreetMap, so Find a Parish and My Parish show the times too.
4. **Check:** every time is looked for again on its source page, about 15 churches are compared day by day, and all the tests run.
5. **Open a draft pull request**, merge it once GitHub’s tests pass, check the live site, send the owner a short note, and go straight on to the next area.

## The owner’s decisions

Made on 2026-12-30 (`docs/owner-requests/2026-12-30.md`).

- **Merging:** a pull request that only adds times merges once GitHub’s tests and the preview build pass, with no conflicts and no open review comments. Then the live site is checked and the owner gets a short note. “Only adds times” means new churches and their times, the region names and descriptions they need, the matching test numbers and the roadmap line. A change to how the site works, to the times of a church already listed or to the rules waits for the owner’s word.
- **In the background:** areas follow one another without waiting for the owner’s go-ahead, in fewer, bigger pull requests.
- **A diocese’s own directory** may be used only where the parish’s own site gives no times or refuses automated visits, and only if it is official and dated within the last year. The page says the times come from it. The Diocese of Cleveland’s stays out.
- **Order:** nearest to Ohio first, then one region at a time.
- **MassTimes.org** isn’t used: its data [may not be used without written permission](https://masstimes.org/components/about/about.html).

Puerto Rico isn’t counted: its dioceses have their own bishops’ conference. It can be added at the end.
