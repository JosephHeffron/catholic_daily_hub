import type { Region } from './timesTable'

/** The towns in each region, for “What each region covers” on a state's page. */
export const COVERS: Record<Region, string> = {
  South: 'Cincinnati and its suburbs',
  Central: 'Middletown, Hamilton and Mason',
  Southeast: 'Clermont, Brown and nearby counties',
  Southwest: 'Cincinnati’s West Side and Harrison',
  Northeast: 'Dayton, Springfield and nearby counties',
  Northwest: 'Troy, Sidney, Celina and nearby counties',
  'Northern Kentucky': 'Covington, Newport, Florence, Maysville and nearby counties',
  'Southeast Indiana': 'Lawrenceburg, Batesville, Brookville, Greensburg, Shelbyville and nearby',
  Columbus: 'Columbus and its suburbs, Delaware, Marysville, London and Johnstown',
  'North of Columbus':
    'Marion, Mount Vernon, Coshocton, Millersburg, Dover, New Philadelphia and nearby',
  'East of Columbus': 'Newark, Lancaster, Zanesville, Logan, Somerset and nearby',
  'South of Columbus':
    'Chillicothe, Circleville, Washington Court House, Jackson, Portsmouth and nearby',
  Toledo: 'Toledo and its suburbs, Perrysburg, Bowling Green, Swanton and nearby',
  'West of Toledo': 'Defiance, Bryan, Napoleon, Wauseon, Paulding and nearby',
  'Lima and Findlay': 'Lima, Findlay, Ottawa, Delphos, Van Wert and nearby',
  'Sandusky and Mansfield':
    'Sandusky, Fremont, Tiffin, Fostoria, Norwalk, Bucyrus, Mansfield, Shelby and nearby',
  Cleveland: 'the city of Cleveland',
  'Cleveland’s eastern suburbs':
    'Euclid, Cleveland Heights, Shaker Heights, Lyndhurst, Solon, Chagrin Falls and nearby',
  'Cleveland’s western suburbs':
    'Lakewood, Rocky River, Westlake, North Olmsted, Berea, Strongsville and nearby',
  'Cleveland’s southern suburbs':
    'Parma, Garfield Heights, Independence, Brecksville, North Royalton, Bedford and nearby',
  Akron: 'Akron, Cuyahoga Falls, Stow, Hudson, Fairlawn, Barberton, Norton, Twinsburg and nearby',
  'Lorain and Elyria':
    'Lorain, Elyria, Avon, Avon Lake, Amherst, North Ridgeville, Oberlin, Wellington and nearby',
  'Mentor and Chardon':
    'Mentor, Willoughby, Painesville, Kirtland, Madison, Chardon, Middlefield and nearby',
  'Medina and Wooster':
    'Medina, Brunswick, Wadsworth, Wooster, Orrville, Ashland, Loudonville and nearby',
  'Youngstown and Salem':
    'Youngstown, Boardman, Austintown, Canfield, Struthers, Columbiana, Salem, East Liverpool and nearby',
  'Warren and Ashtabula':
    'Warren, Niles, Girard, Hubbard, Cortland, Ashtabula, Conneaut, Geneva and nearby',
  'Canton and Kent':
    'Canton, Massillon, North Canton, Alliance, Kent, Ravenna, Streetsboro, Aurora and nearby',
  'Steubenville and Carrollton':
    'Steubenville, Wintersville, Toronto, Carrollton, Minerva, Malvern, Cadiz, Hopedale and nearby',
  'St. Clairsville and Cambridge':
    'St. Clairsville, Martins Ferry, Bellaire, Barnesville, Cambridge, Caldwell, Woodsfield and nearby',
  'Marietta and Athens':
    'Marietta, Beverly, McConnelsville, Athens, Pomeroy, Gallipolis, Ironton, Chesapeake and nearby',
  Indianapolis: 'the city of Indianapolis, Speedway and Beech Grove',
  'Greenwood and Danville':
    'Greenwood, Plainfield, Danville, Brownsburg, Mooresville, Greenfield and Fortville',
  'Bloomington and Columbus':
    'Bloomington, Columbus, Bedford, Seymour, North Vernon, Franklin, Martinsville, French Lick and nearby',
  'New Albany and Madison':
    'New Albany, Jeffersonville, Clarksville, Corydon, Madison, Scottsburg, Salem and nearby',
  'Tell City': 'Tell City, Cannelton, Troy, St. Meinrad and nearby, in Central Time',
  'Terre Haute': 'Terre Haute, Brazil, Greencastle, Clinton and Rockville',
  'Richmond and Connersville':
    'Richmond, Connersville, New Castle, Rushville, Liberty and Cambridge City',
  Evansville:
    'Evansville, Newburgh, Mount Vernon, Princeton, Boonville, Rockport, Santa Claus and nearby, in Central Time',
  'Jasper and Vincennes':
    'Jasper, Huntingburg, Ferdinand, Vincennes, Washington, Loogootee, Linton, Sullivan and nearby, in Eastern Time',
  'Fort Wayne': 'Fort Wayne, New Haven, Monroeville and nearby',
  'Auburn and Huntington':
    'Auburn, Angola, Kendallville, Columbia City, Warsaw, Huntington, Wabash, Bluffton, Decatur and nearby',
  'South Bend and Elkhart':
    'South Bend, Notre Dame, Mishawaka, Granger, Elkhart, Goshen, Plymouth, Culver and nearby',
  'Gary and Hammond':
    'Gary, Hammond, East Chicago, Whiting, Merrillville, Crown Point, Schererville, Munster and nearby, in Central Time',
  'Valparaiso and Michigan City':
    'Valparaiso, Portage, Chesterton, Michigan City, La Porte, Knox and nearby, in Central Time',
  'Lafayette and Muncie':
    'Lafayette, Carmel, Fishers, Noblesville, Kokomo, Muncie, Anderson, Logansport and nearby',
  Louisville: 'downtown Louisville, St. Matthews, Jeffersontown, Prospect and the east side',
  'South and west Louisville':
    'the south and west sides of Louisville, Shively, Okolona and Fairdale',
  'Shelbyville and La Grange':
    'Shelbyville, La Grange, Pewee Valley, Taylorsville, Mount Washington, Shepherdsville and nearby',
  'Bardstown and Lebanon': 'Bardstown, New Haven, Springfield, Lebanon, Campbellsville and nearby',
  'Elizabethtown and Glasgow':
    'Elizabethtown, Radcliff, Brandenburg and Hodgenville, and Glasgow, Columbia, Jamestown and nearby in Central Time',
  'Lexington and Frankfort':
    'Lexington, Frankfort, Georgetown, Versailles, Nicholasville, Winchester, Harrodsburg and nearby',
  'Richmond and Somerset':
    'Richmond, Berea, Danville, Somerset, London, Corbin, Middlesboro and nearby',
  'Ashland and Pikeville':
    'Ashland, Morehead, Paintsville, Prestonsburg, Pikeville, Hazard, Harlan and nearby',
  Owensboro: 'Owensboro, Whitesville, Hawesville, Calhoun, Beaver Dam and nearby, in Central Time',
  'Henderson and Madisonville':
    'Henderson, Morganfield, Madisonville, Marion, Central City and nearby, in Central Time',
  'Bowling Green and Leitchfield':
    'Bowling Green, Russellville, Franklin, Leitchfield, Hardinsburg and nearby, in Central Time',
  'Paducah and Hopkinsville':
    'Paducah, Mayfield, Murray, Calvert City, Hopkinsville, Oak Grove and nearby, in Central Time',
  'Wheeling and Weirton': 'Wheeling, Weirton, Follansbee, Wellsburg, Moundsville and nearby',
  'Clarksburg and Morgantown':
    'Clarksburg, Fairmont, Morgantown, Kingwood, Grafton, Buckhannon, Weston, Elkins and nearby',
  'Martinsburg and Keyser':
    'Martinsburg, Charles Town, Shepherdstown, Berkeley Springs, Keyser, Romney, Petersburg and nearby',
  'Parkersburg and New Martinsville':
    'Parkersburg, Vienna, Ravenswood, Point Pleasant, Spencer, St. Marys, New Martinsville and nearby',
  'Charleston and Huntington':
    'Charleston, Huntington, Hurricane, St. Albans, Madison, Logan, Williamson, Gassaway and nearby',
  'Beckley and Bluefield':
    'Beckley, Oak Hill, Bluefield, Princeton, Welch, White Sulphur Springs, Summersville, Marlinton and nearby',
}
