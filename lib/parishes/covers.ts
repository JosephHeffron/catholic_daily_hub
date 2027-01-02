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
  Detroit: 'Detroit and Hamtramck',
  'Grosse Pointe and St. Clair Shores':
    'Grosse Pointe Farms, Grosse Pointe Park, Grosse Pointe Woods and St. Clair Shores',
  'Dearborn and Downriver':
    'Dearborn, Dearborn Heights, Allen Park, Lincoln Park, Taylor, Southgate, Wyandotte, Trenton and nearby',
  'Livonia and Canton':
    'Livonia, Redford, Westland, Garden City, Canton, Plymouth, Northville, Belleville and nearby',
  'Southfield and Royal Oak':
    'Southfield, Royal Oak, Berkley, Birmingham, Clawson, Madison Heights, Oak Park, Troy and nearby',
  'Farmington and Novi':
    'Farmington, Farmington Hills, Novi, South Lyon, Walled Lake, West Bloomfield, Milford, White Lake and nearby',
  'Pontiac and Rochester':
    'Pontiac, Auburn Hills, Bloomfield Hills, Rochester, Rochester Hills, Clarkston, Lake Orion, Waterford and nearby',
  'Warren and Sterling Heights':
    'Warren, Center Line, Eastpointe, Roseville, Sterling Heights, Utica, Clinton Township, Mount Clemens and nearby',
  'Shelby Township and Romeo':
    'Shelby Township, Macomb Township, Romeo, Armada, New Baltimore, Richmond, Memphis and nearby',
  'Port Huron and Lapeer':
    'Port Huron, Marysville, St. Clair, Marine City, Algonac, Yale, Imlay City, Lapeer and nearby',
  'Monroe County': 'Monroe, Carleton, Newport, Ida, Erie, Temperance and nearby',
  'Grand Rapids':
    'Grand Rapids, Wyoming, Kentwood, Grandville, Rockford, Lowell, Sparta, Cedar Springs and nearby',
  'Holland and Grand Haven':
    'Holland, Jenison, Allendale, Coopersville, Spring Lake, Grand Haven and nearby',
  'Muskegon and Ludington':
    'Muskegon, Montague, Shelby, Hart, Pentwater, Ludington, Fremont, Newaygo, Baldwin and nearby',
  'Big Rapids and Ionia':
    'Big Rapids, Reed City, Howard City, Greenville, Belding, Ionia, Portland and nearby',
  'Greater Lansing':
    'Lansing, East Lansing, Okemos, DeWitt, St. Johns, Owosso, Mason, Charlotte and nearby',
  'Flint and Genesee County':
    'Flint, Burton, Grand Blanc, Davison, Flushing, Swartz Creek, Clio, Fenton and nearby',
  'Ann Arbor and Livingston County':
    'Ann Arbor, Ypsilanti, Saline, Dexter, Chelsea, Brighton, Howell, Fowlerville and nearby',
  'Jackson, Adrian and Hillsdale':
    'Jackson, Concord, Brooklyn, Tecumseh, Adrian, Blissfield, Hudson, Hillsdale and nearby',
  'Kalamazoo and Battle Creek':
    'Kalamazoo, Portage, Battle Creek, Marshall, Allegan, Hastings, Coldwater, Sturgis, Three Rivers and nearby',
  'St. Joseph and South Haven':
    'St. Joseph, Benton Harbor, Bridgman, New Buffalo, Niles, Dowagiac, Paw Paw, South Haven and nearby',
  Saginaw: 'Saginaw, Bridgeport, Frankenmuth, Birch Run, Freeland, Chesaning, Hemlock and nearby',
  'Bay City and Midland':
    'Bay City, Essexville, Midland, Auburn, Pinconning, Standish, Au Gres and nearby',
  'Michigan’s Thumb':
    'Bad Axe, Harbor Beach, Caseville, Port Austin, Sandusky, Marlette, Caro, Vassar and nearby',
  'Mount Pleasant and Alma':
    'Mount Pleasant, Shepherd, Clare, Harrison, Gladwin, Alma, St. Louis, Ithaca and nearby',
  'Traverse City and Manistee':
    'Traverse City, Suttons Bay, Elk Rapids, Kalkaska, Frankfort, Manistee, Onekama and nearby',
  'Gaylord and Petoskey':
    'Gaylord, Petoskey, Harbor Springs, Charlevoix, Boyne City, Cheboygan, Mackinaw City, Beaver Island and nearby',
  'Alpena and Oscoda':
    'Alpena, Rogers City, Onaway, Hillman, Harrisville, Oscoda, East Tawas, Mio and nearby',
  'Cadillac and West Branch':
    'Cadillac, Lake City, Houghton Lake, Roscommon, Grayling, West Branch and nearby',
  'Marquette and Munising':
    'Marquette, Ishpeming, Negaunee, Gwinn, Republic, Munising, Au Train and nearby',
  'Sault Ste. Marie and St. Ignace':
    'Sault Ste. Marie, DeTour Village, Drummond Island, St. Ignace, Mackinac Island, Newberry and nearby',
  'Escanaba and Iron Mountain':
    'Escanaba, Gladstone and Manistique, and Menominee, Iron Mountain, Kingsford, Norway, Iron River and nearby in Central Time',
  'Houghton and Ironwood':
    'Houghton, Hancock, Calumet, Baraga, L’Anse and Ontonagon, and Ironwood, Bessemer, Wakefield and Watersmeet in Central Time',
  Pittsburgh:
    'Pittsburgh and all of Allegheny, Beaver, Butler, Greene, Lawrence and Washington Counties; most parish websites here refuse automated visits, so most churches are links only',
  'Greensburg and Latrobe':
    'Greensburg, Latrobe, Jeannette, Ligonier, Mount Pleasant, Scottdale, Monessen, Belle Vernon and nearby',
  'New Kensington and Murrysville':
    'New Kensington, Lower Burrell, Vandergrift, Murrysville, Export, Irwin, North Huntingdon, Trafford and nearby',
  'Indiana County and Kittanning':
    'Indiana, Blairsville, Saltsburg, Clymer, Kittanning, Ford City, Leechburg, Freeport and nearby',
  'Uniontown and Connellsville':
    'Uniontown, Connellsville, Brownsville, Masontown, Perryopolis, Point Marion and nearby',
  Erie: 'the city of Erie, Fairview, Girard, Edinboro, North East, Corry, Union City and nearby',
  'Meadville and Sharon':
    'Meadville, Cambridge Springs, Linesville, Greenville, Sharon, Hermitage, Mercer, Grove City and nearby',
  'Warren and Bradford':
    'Warren, Bradford, Kane, Ridgway, St. Marys, Emporium, Smethport, Coudersport and nearby',
  'Oil City and DuBois':
    'Oil City, Franklin, Titusville, Clarion, Brookville, Punxsutawney, DuBois, Clearfield and nearby',
  'Altoona and Bedford':
    'Altoona, Hollidaysburg, Tyrone, Bedford, Everett, McConnellsburg, Huntingdon, Mount Union and nearby',
  'Johnstown and Somerset':
    'Johnstown, Ebensburg, Cresson, Northern Cambria, Portage, Windber, Somerset, Meyersdale and nearby',
  'State College and Lock Haven':
    'State College, Bellefonte, Philipsburg, Snow Shoe, Spring Mills, Lock Haven, Renovo and nearby',
  'Harrisburg and Carlisle':
    'Harrisburg, Camp Hill, Mechanicsburg, Carlisle, Enola, Hershey, Middletown, Lykens, Millersburg and nearby',
  'York and Gettysburg':
    'York, Hanover, Dallastown, Spring Grove, New Freedom, Gettysburg, McSherrystown, New Oxford and nearby',
  'Lancaster and Lebanon':
    'Lancaster, Lititz, Ephrata, Elizabethtown, Mount Joy, Columbia, Quarryville, Lebanon, Annville and nearby',
  Chambersburg: 'Chambersburg, Waynesboro, Greencastle, Mercersburg, Shippensburg and nearby',
  'Sunbury and Bloomsburg':
    'Sunbury, Lewisburg, Danville, Bloomsburg, Berwick, Mount Carmel, Shamokin, Selinsgrove, Lewistown and nearby',
  Allentown:
    'Allentown, Whitehall, Catasauqua, Coplay, Emmaus, Coopersburg, Orefield, Slatington and nearby',
  'Bethlehem and Easton':
    'Bethlehem, Easton, Nazareth, Northampton, Bath, Hellertown, Bangor, Pen Argyl and nearby',
  Reading:
    'Reading, Shillington, Mohnton, Robesonia, Kutztown, Hamburg, Boyertown, Douglassville and nearby',
  'Pottsville and Jim Thorpe':
    'Pottsville, Schuylkill Haven, Frackville, Shenandoah, Tamaqua, Jim Thorpe, Lehighton, Palmerton and nearby',
  Scranton:
    'Scranton, Dunmore, Dickson City, Olyphant, Archbald, Carbondale, Clarks Summit, Moscow and nearby',
  'Wilkes-Barre and Pittston':
    'Wilkes-Barre, Kingston, Pittston, Nanticoke, Plains, Dallas, Mountain Top, Bear Creek and nearby',
  Hazleton: 'Hazleton, West Hazleton, Drums, Conyngham, Freeland, White Haven and nearby',
  'The Poconos':
    'Stroudsburg, East Stroudsburg, Tannersville, Brodheadsville, Cresco, Milford, Matamoras, Lords Valley and nearby',
  'Honesdale and Montrose':
    'Honesdale, Hawley, Lake Ariel, Waymart, Forest City, Susquehanna, Montrose, Tunkhannock and nearby',
  Williamsport:
    'Williamsport, South Williamsport, Montoursville, Muncy, Jersey Shore, Ralston and nearby',
  'Towanda and Wellsboro':
    'Towanda, Sayre, Wyalusing, Canton, Troy, Dushore, Mansfield, Wellsboro, Elkland and nearby',
  'Center City and South Philadelphia':
    'Philadelphia from the cathedral, Old City and Spring Garden south to the stadiums',
  'Northeast Philadelphia':
    'Philadelphia from Fishtown, Kensington and Port Richmond to Mayfair, Fox Chase and Somerton',
  'North and West Philadelphia':
    'Philadelphia from Northern Liberties to Germantown, Chestnut Hill and Roxborough, and west of the Schuylkill River',
  'Bucks County':
    'Bensalem, Bristol, Levittown, Morrisville, Yardley, Newtown, Warminster, Doylestown, New Hope, Quakertown and nearby',
  'Montgomery County':
    'Norristown, King of Prussia, Conshohocken, Ardmore, Jenkintown, Ambler, Lansdale, Collegeville, Pottstown and nearby',
  'Chester County':
    'West Chester, Exton, Downingtown, Coatesville, Malvern, Paoli, Phoenixville, Kennett Square, Oxford and nearby',
  'Delaware County':
    'Chester, Media, Springfield, Havertown, Upper Darby, Drexel Hill, Darby, Broomall, Newtown Square and nearby',
  'Chicago’s Loop and West Side':
    'Chicago from the cathedral and the Loop to Pilsen, Little Village, Ukrainian Village, Garfield Park and Austin, in Central Time',
  'Chicago’s North Side':
    'Chicago from Lincoln Park and Lake View to Uptown, Edgewater, Rogers Park, Lincoln Square and Albany Park, in Central Time',
  'Chicago’s Northwest Side':
    'Chicago from Bucktown and Logan Square to Belmont Cragin, Portage Park, Jefferson Park and Edison Park, and Harwood Heights, in Central Time',
  'Chicago’s Southwest Side':
    'Chicago from Brighton Park and Gage Park to Garfield Ridge, Ashburn, Beverly and Mount Greenwood, in Central Time',
  'Chicago’s South Side':
    'Chicago from Bridgeport and Back of the Yards to Hyde Park, South Shore, Roseland, South Chicago and Hegewisch, in Central Time',
  'Evanston and the North Shore':
    'Evanston, Skokie, Wilmette, Winnetka, Glenview, Northbrook, Morton Grove, Niles and Park Ridge, in Central Time',
  'Waukegan and Lake County':
    'Waukegan, North Chicago, Gurnee, Antioch, Grayslake, Mundelein, Libertyville, Lake Zurich, Lake Forest, Highland Park, Deerfield and nearby, in Central Time',
  'Des Plaines and Schaumburg':
    'Des Plaines, Schaumburg, Arlington Heights, Mount Prospect, Palatine, Elk Grove Village, Barrington, Bartlett, Wheeling and nearby, in Central Time',
  'Oak Park and Cicero':
    'Oak Park, Cicero, Berwyn, River Forest, Melrose Park, Franklin Park, Westchester, Riverside, Brookfield, La Grange, Western Springs and nearby, in Central Time',
  'Oak Lawn and Orland Park':
    'Oak Lawn, Burbank, Evergreen Park, Summit, Palos Heights, Orland Park, Tinley Park, Oak Forest, Lemont and nearby, in Central Time',
  'Calumet City and Harvey':
    'Calumet City, Lansing, South Holland, Harvey, Blue Island, Homewood, Flossmoor, Chicago Heights and nearby, in Central Time',
  'Elmhurst and Lombard':
    'Elmhurst, Lombard, Villa Park, Oakbrook Terrace, Addison, Bensenville, Wood Dale and Itasca, in Central Time',
  'Wheaton and Carol Stream':
    'Wheaton, Carol Stream, Glen Ellyn, Glendale Heights, Bloomingdale, Roselle, West Chicago, Winfield and Warrenville, in Central Time',
  'Naperville and Downers Grove':
    'Naperville, Lisle, Downers Grove, Woodridge, Darien, Westmont, Clarendon Hills, Hinsdale, Bolingbrook and eastern Aurora, in Central Time',
  'Joliet and Lockport':
    'Joliet, Rockdale, Crest Hill, Shorewood, Lockport, Romeoville and Plainfield, in Central Time',
  'New Lenox and Frankfort':
    'New Lenox, Frankfort, Mokena, Homer Glen, Manhattan, Monee, Steger and Peotone, in Central Time',
  'Morris and Yorkville':
    'Morris, Yorkville, Oswego, Plano, Minooka, Channahon, Wilmington, Braidwood, Coal City and nearby, in Central Time',
  'Kankakee and Watseka':
    'Kankakee, Bourbonnais, Bradley, Manteno, Momence, Herscher, Watseka, Gilman, Paxton, Gibson City and nearby, in Central Time',
  'Peoria and Pekin':
    'Peoria, East Peoria, Pekin, Morton, Washington, Metamora, Chillicothe, Princeville, Lacon, Canton and nearby, in Central Time',
  'Bloomington and Pontiac':
    'Bloomington, Normal, El Paso, Pontiac, Dwight, Fairbury, Lincoln, Clinton, Farmer City and nearby, in Central Time',
  'Champaign and Danville':
    'Champaign, Urbana, Rantoul, Mahomet, Monticello, Tolono, Philo, Danville, Hoopeston and nearby, in Central Time',
  'Rock Island and Moline':
    'Rock Island, Moline, East Moline, Silvis, Milan, Coal Valley, Geneseo, Kewanee, Galva, Aledo and nearby, in Central Time',
  'Galesburg and Macomb':
    'Galesburg, Monmouth, Macomb, Bushnell, Rushville, Carthage, Nauvoo, Warsaw and nearby, in Central Time',
  'LaSalle and Ottawa':
    'LaSalle, Peru, Oglesby, Spring Valley, Princeton, Mendota, Ottawa, Marseilles, Streator, Minonk and nearby, in Central Time',
  'Belleville and East St. Louis':
    'Belleville, East St. Louis, Cahokia Heights, Fairview Heights, O’Fallon, Shiloh, Mascoutah, Lebanon, Freeburg and nearby, in Central Time',
  'Waterloo and Red Bud':
    'Waterloo, Columbia, Valmeyer, Red Bud, Prairie du Rocher, Chester, Sparta and nearby, in Central Time',
  'Breese and Centralia':
    'Breese, Carlyle, Trenton, New Baden, Germantown, Centralia, Salem, Nashville, Okawville and nearby, in Central Time',
  'Carbondale and Marion':
    'Carbondale, Murphysboro, Marion, Herrin, Benton, Du Quoin, Pinckneyville, Harrisburg, Metropolis, Cairo and nearby, in Central Time',
  'Mount Vernon and Olney':
    'Mount Vernon, Fairfield, Flora, Olney, Lawrenceville, Mount Carmel, Carmi and nearby, in Central Time',
  'Rockford and Belvidere':
    'Rockford, Loves Park, Belvidere, Roscoe, South Beloit, Pecatonica, Durand and nearby, in Central Time',
  'Crystal Lake and McHenry':
    'Crystal Lake, McHenry, Woodstock, Algonquin, Cary, Huntley, Harvard, Marengo, Richmond and nearby, in Central Time',
  'Elgin and Carpentersville':
    'Elgin, Carpentersville, West Dundee, Gilberts and Hampshire, in Central Time',
  'Aurora and St. Charles':
    'Aurora, North Aurora, Batavia, Geneva, St. Charles, Elburn, Sugar Grove and nearby, in Central Time',
  'DeKalb and Sycamore':
    'DeKalb, Sycamore, Genoa, Maple Park, Sandwich and Somonauk, in Central Time',
  'Dixon and Sterling':
    'Dixon, Amboy, Sterling, Rock Falls, Morrison, Fulton, Rochelle, Oregon, Byron, Polo and nearby, in Central Time',
  'Freeport and Galena':
    'Freeport, Lena, Galena, East Dubuque, Elizabeth, Stockton, Warren, Savanna, Mount Carroll and nearby, in Central Time',
  'Springfield and Chatham':
    'Springfield, Chatham, Sherman, Riverton, Rochester, Auburn, New Berlin and Illiopolis, in Central Time',
  'Jacksonville and Petersburg':
    'Jacksonville, Winchester, Waverly, Ashland, Virginia, Beardstown, Petersburg, Athens and nearby, in Central Time',
  'Quincy and Pittsfield':
    'Quincy, Liberty, Mendon, Camp Point, Mount Sterling and Pittsfield, in Central Time',
  'Decatur and Taylorville':
    'Decatur, Mount Zion, Sullivan, Taylorville, Kincaid, Pana, Shelbyville, Moweaqua and nearby, in Central Time',
  'Mattoon and Paris':
    'Mattoon, Charleston, Neoga, Tuscola, Arcola, Villa Grove, Paris, Marshall, Casey, Greenup and nearby, in Central Time',
  'Effingham and Newton':
    'Effingham, Teutopolis, Dieterich, Altamont, Sigel, Vandalia, Ramsey, Newton, Robinson, Oblong and nearby, in Central Time',
  'Litchfield and Carlinville':
    'Litchfield, Hillsboro, Nokomis, Raymond, Carlinville, Gillespie, Staunton, Virden, Brighton and nearby, in Central Time',
  'Alton and Jerseyville':
    'Alton, Godfrey, Bethalto, Wood River, Jerseyville, Grafton, Hardin, Brussels, Carrollton, White Hall and nearby, in Central Time',
  'Edwardsville and Highland':
    'Edwardsville, Glen Carbon, Maryville, Collinsville, Granite City, Troy, Marine, Highland, Greenville and nearby, in Central Time',
  'Milwaukee North Side':
    'Milwaukee north of Interstate 94, from downtown and the East Side to Brown Deer, with Shorewood, Whitefish Bay and Fox Point, in Central Time',
  'Milwaukee South Side':
    'Milwaukee south of Interstate 94, Bay View, Cudahy, St. Francis, South Milwaukee and Oak Creek, in Central Time',
  'West Allis and Wauwatosa':
    'West Allis, Wauwatosa, Greenfield, Greendale, Hales Corners and Franklin, in Central Time',
  'Waukesha and Brookfield':
    'Waukesha, Brookfield, Elm Grove, New Berlin, Muskego, Big Bend, Mukwonago, Genesee and Eagle, in Central Time',
  'Pewaukee and Oconomowoc':
    'Pewaukee, Oconomowoc, Hartland, North Lake, Monches, Nashotah, Dousman, Menomonee Falls and Butler, in Central Time',
  'West Bend and Hartford':
    'West Bend, Hartford, Slinger, Hubertus, Germantown, Allenton, Kewaskum, Newburg and nearby, in Central Time',
  'Cedarburg and Mequon':
    'Cedarburg, Mequon, Grafton, Port Washington, Saukville, Belgium and Fredonia, in Central Time',
  'Beaver Dam and Mayville':
    'Beaver Dam, Mayville, Horicon, Lomira, Theresa, Fox Lake, Reeseville, Clyman, Neosho and nearby, in Central Time',
  'Fond du Lac and Ripon':
    'Fond du Lac, North Fond du Lac, Ripon, Waupun, Campbellsport, Oakfield, Mount Calvary, St. Cloud and nearby, in Central Time',
  'Sheboygan and Plymouth':
    'Sheboygan, Kohler, Sheboygan Falls, Plymouth, Elkhart Lake and Random Lake, in Central Time',
  'Racine and Burlington':
    'Racine, Caledonia, Mount Pleasant, Sturtevant, Union Grove, Kansasville, Waterford, Wind Lake, Burlington and nearby, in Central Time',
  'Kenosha and Twin Lakes':
    'Kenosha, Pleasant Prairie, Bristol, Twin Lakes, Wilmot and New Munster, in Central Time',
  'Lake Geneva and Whitewater':
    'Lake Geneva, Delavan, Elkhorn, Fontana, East Troy and Whitewater, in Central Time',
  'La Crosse and Onalaska':
    'La Crosse, Onalaska, Holmen, West Salem, St. Joseph Ridge, Coon Valley, Genoa and nearby, in Central Time',
  'Tomah and Sparta':
    'Tomah, Sparta, Cashton, Norwalk, Wilton, Kendall, Camp Douglas, Warrens, Black River Falls, Melrose and nearby, in Central Time',
  'Mauston and Necedah':
    'Mauston, Necedah, New Lisbon, Lyndon Station, Friendship, Elroy, Wonewoc, Hillsboro, Cazenovia and nearby, in Central Time',
  'Viroqua and Richland Center':
    'Viroqua, Richland Center, Prairie du Chien, Gays Mills, Seneca, Eastman, Wauzeka, Lone Rock and nearby, in Central Time',
  'Arcadia and Galesville':
    'Arcadia, Galesville, Trempealeau, Ettrick, Blair, Whitehall, Independence, Fountain City, Alma, Alma Center and nearby, in Central Time',
  'Eau Claire and Menomonie':
    'Eau Claire, Altoona, Fall Creek, Menomonie, Elk Mound, Boyceville and Rock Falls, in Central Time',
  'Chippewa Falls and Stanley':
    'Chippewa Falls, Bloomer, Cadott, Boyd, Stanley, Thorp, Owen, Cornell, Jim Falls and nearby, in Central Time',
  'Durand and Ellsworth':
    'Durand, Mondovi, Arkansaw, Plum City, Ellsworth, Elmwood, Spring Valley, Prescott and nearby, in Central Time',
  'Marshfield and Neillsville':
    'Marshfield, Spencer, Stratford, Auburndale, Colby, Abbotsford, Dorchester, Loyal, Greenwood, Willard, Neillsville and nearby, in Central Time',
  'Wausau and Mosinee':
    'Wausau, Rothschild, Schofield, Weston, Mosinee, Marathon, Edgar, Athens, Hatley and nearby, in Central Time',
  'Stevens Point and Plover':
    'Stevens Point, Plover, Custer, Polonia, Rosholt, Amherst, Almond, Junction City, Milladore and nearby, in Central Time',
  'Wisconsin Rapids':
    'Wisconsin Rapids, Port Edwards, Nekoosa, Rudolph, Vesper and Pittsville, in Central Time',
  'Green Bay and De Pere':
    'Green Bay, De Pere, Ashwaubenon, Howard, Bellevue, Ledgeview and Bay Settlement, in Central Time',
  'Kewaunee and Luxemburg':
    'Kewaunee, Algoma, Luxemburg, Casco, Denmark, Champion, Dyckesville, New Franken, Tisch Mills and nearby, in Central Time',
  'Door County':
    'Sturgeon Bay, Brussels, Jacksonport, Baileys Harbor, Egg Harbor, Fish Creek, Sister Bay and Washington Island, in Central Time',
  'Appleton and Kaukauna':
    'Appleton, Kaukauna, Kimberly, Little Chute, Combined Locks, Greenville, Hortonville, Freedom, Wrightstown, Greenleaf and nearby, in Central Time',
  'Oshkosh and Neenah': 'Oshkosh, Neenah, Menasha, Winneconne and Omro, in Central Time',
  'Manitowoc and Two Rivers':
    'Manitowoc, Two Rivers, Mishicot, Francis Creek, Whitelaw, Clarks Mills, St. Nazianz and nearby, in Central Time',
  'Chilton and Kiel':
    'Chilton, Kiel, New Holstein, Brillion, Hilbert, Stockbridge, Sherwood and St. Anna, in Central Time',
  'Shawano and Clintonville':
    'Shawano, Clintonville, Keshena, Neopit, Gresham, Cecil, Marion, Bear Creek, Tigerton, Wittenberg, Birnamwood and nearby, in Central Time',
  'Pulaski and Seymour':
    'Pulaski, Seymour, Oneida, Krakow, Sobieski, Little Suamico, Suamico, Black Creek and Shiocton, in Central Time',
  'Waupaca and New London':
    'Waupaca, New London, Weyauwega, Manawa, Wautoma, Plainfield, Redgranite and Poy Sippi, in Central Time',
  'Marinette and Oconto':
    'Marinette, Peshtigo, Crivitz, Wausaukee, Niagara, Coleman, Oconto, Oconto Falls, Gillett, Suring, Lakewood and nearby, in Central Time',
  'Antigo and Crandon':
    'Antigo, Crandon, Elcho, White Lake, Laona, Wabeno, Goodman, Armstrong Creek, Florence and nearby, in Central Time',
  'Madison and Janesville':
    'Madison, Monona, Verona, Mount Horeb, Cottage Grove, McFarland, Stoughton, Oregon, Evansville, Edgerton, Janesville, Beloit and nearby, in Central Time',
  'Waunakee and Watertown':
    'Waunakee, Middleton, Cross Plains, Lodi, DeForest, Sun Prairie, Columbus, Watertown, Lake Mills, Jefferson, Fort Atkinson, Milton and nearby, in Central Time',
  'Platteville and Monroe':
    'Platteville, Monroe, Lancaster, Boscobel, Fennimore, Dodgeville, Mineral Point, Darlington, Shullsburg, Cuba City, Cassville and nearby, in Central Time',
  'Baraboo and Portage':
    'Baraboo, Portage, Sauk City, Reedsburg, Wisconsin Dells, Spring Green, Montello, Princeton, Green Lake, Berlin and nearby, in Central Time',
  'Superior and Solon Springs':
    'Superior, Foxboro, Lake Nebagamon, Solon Springs, Gordon and Minong, in Central Time',
  'Ashland and Hurley':
    'Ashland, Odanah, Sanborn, Highbridge, Mellen, Glidden, Clam Lake, Saxon and Hurley, in Central Time',
  'Bayfield and Iron River':
    'Bayfield, Red Cliff, La Pointe on Madeline Island, Washburn, Cornucopia and Iron River, in Central Time',
  'Hayward and Spooner':
    'Hayward, Cable, Reserve, New Post, Stone Lake, Winter, Spooner, Shell Lake, Sarona, Webster and Danbury, in Central Time',
  'Rice Lake and Barron':
    'Rice Lake, Barron, Cameron, Chetek, Cumberland, Turtle Lake, Almena, Haugen, Birchwood and nearby, in Central Time',
  'Hudson and River Falls':
    'Hudson, River Falls, New Richmond, Erin Prairie, Somerset, Hammond, Glenwood City and Wilson, in Central Time',
  'Amery and Osceola':
    'Amery, Osceola, East Farmington, Balsam Lake, Clear Lake, Frederic and Grantsburg, in Central Time',
  'Ladysmith and Bruce':
    'Ladysmith, Bruce, Weyerhaeuser, Tony, Hawkins, Sheldon and Holcombe, in Central Time',
  'Medford and Park Falls':
    'Medford, Stetsonville, Rib Lake, Gilman, Jump River, Lublin, Phillips, Prentice, Catawba, Park Falls, Fifield and Butternut, in Central Time',
  'Rhinelander and Merrill':
    'Rhinelander, Merrill, Tomahawk, Harrison, Pelican Lake, Three Lakes, Sugar Camp and nearby, in Central Time',
  'Eagle River and Woodruff':
    'Eagle River, Woodruff, Mercer, Lac du Flambeau, Manitowish Waters, Boulder Junction, Sayner, Phelps and Land O’ Lakes, in Central Time',
  'Minneapolis, North Side':
    'Minneapolis north of Interstate 394 and downtown, Northeast Minneapolis and St. Anthony, in Central Time',
  'Minneapolis, South Side': 'Minneapolis south of Interstate 394 and downtown, in Central Time',
  'St. Paul': 'St. Paul, in Central Time',
  'Maplewood and Shoreview':
    'Maplewood, North St. Paul, Roseville, Little Canada, New Brighton, Shoreview, White Bear Lake and Mahtomedi, in Central Time',
  'Woodbury and Stillwater':
    'Woodbury, Oakdale, Cottage Grove, St. Paul Park, Stillwater, Bayport and Lake St. Croix Beach, in Central Time',
  'Blaine and Forest Lake':
    'Blaine, Coon Rapids, Anoka, Ramsey, Fridley, Columbia Heights, Ham Lake, Lino Lakes, Hugo, Forest Lake, North Branch, Rush City and nearby, in Central Time',
  'Maple Grove and Plymouth':
    'Maple Grove, Plymouth, Brooklyn Park, Brooklyn Center, Robbinsdale, Crystal, New Hope, Golden Valley, Medina, Corcoran, Dayton, Rogers and nearby, in Central Time',
  'Edina and Bloomington':
    'Edina, Bloomington, Richfield, St. Louis Park, Hopkins, Minnetonka, Wayzata, Eden Prairie, Excelsior, Mound and nearby, in Central Time',
  'Eagan and Burnsville':
    'Eagan, Burnsville, Lakeville, Farmington, Rosemount, Inver Grove Heights, Mendota, West St. Paul and South St. Paul, in Central Time',
  'Buffalo and Delano':
    'Buffalo, Delano, Monticello, Albertville, St. Michael, Clearwater, Annandale, Maple Lake and Waverly, in Central Time',
  'Chaska and Waconia':
    'Chaska, Chanhassen, Carver, Victoria, Waconia, Cologne, Norwood Young America, Watertown and St. Bonifacius, in Central Time',
  'Shakopee and New Prague':
    'Shakopee, Savage, Prior Lake, Elko New Market, Jordan, Belle Plaine, New Prague, Le Sueur, Le Center, Cleveland and nearby, in Central Time',
  'Faribault and Northfield':
    'Faribault, Northfield, Lonsdale, Montgomery, Waterville, Elysian, Kenyon and nearby, in Central Time',
  'Hastings and Red Wing':
    'Hastings, Red Wing, Cannon Falls, Hampton, Vermillion, Miesville, Goodhue, Zumbrota, Pine Island and nearby, in Central Time',
  'Rochester and Wabasha':
    'Rochester, Byron, Kasson, Dodge Center, Stewartville, Eyota, St. Charles, Plainview, Mazeppa, Lake City, Wabasha, Kellogg and nearby, in Central Time',
  'Winona and Caledonia':
    'Winona, Rollingstone, Lewiston, Rushford, La Crescent, Hokah, Brownsville, Caledonia, Chatfield, Preston, Canton and Lanesboro, in Central Time',
  'Austin and Owatonna':
    'Austin, Owatonna, Medford, Blooming Prairie, Hayfield, Albert Lea, Adams, Lyle, Grand Meadow, LeRoy, Spring Valley and nearby, in Central Time',
  'Mankato and Fairmont':
    'Mankato, St. Clair, Madison Lake, Janesville, Waseca, New Richland, Lake Crystal, Mapleton, Wells, Blue Earth, Fairmont, St. James, Madelia and nearby, in Central Time',
  'Worthington and Pipestone':
    'Worthington, Adrian, Luverne, Pipestone, Slayton, Fulda, Currie, Westbrook, Windom, Heron Lake, Lakefield, Jackson, Sherburn and nearby, in Central Time',
  'New Ulm and St. Peter':
    'New Ulm, St. Peter, Nicollet, North Mankato, Sleepy Eye, Springfield, Lamberton, Sanborn, Comfrey, Morgan and nearby, in Central Time',
  'Marshall and Redwood Falls':
    'Marshall, Redwood Falls, Wabasso, Cottonwood, Minneota, Ghent, Canby, Ivanhoe, Tyler, Lake Benton, Tracy, Milroy and nearby, in Central Time',
  'Willmar and Montevideo':
    'Willmar, Spicer, Benson, Murdock, Clara City, Montevideo, Granite Falls, Dawson, Madison, Appleton, Ortonville, Graceville, Renville, Olivia, Bird Island and nearby, in Central Time',
  'Hutchinson and Litchfield':
    'Hutchinson, Litchfield, Darwin, Watkins, Glencoe, Silver Lake, Winsted, Stewart, Arlington, Gaylord, Winthrop, Gibbon and Fairfax, in Central Time',
  'St. Cloud':
    'St. Cloud, Sartell, Sauk Rapids, St. Stephen, St. Joseph, Collegeville and St. Augusta, in Central Time',
  'Albany and Melrose':
    'Albany, Avon, St. Martin, Melrose, Greenwald, Freeport, New Munich, Holdingford, Upsala and nearby, in Central Time',
  'Cold Spring and Paynesville':
    'Cold Spring, Rockville, Richmond, Kimball, Eden Valley, Paynesville and nearby, in Central Time',
  'Little Falls and Pierz':
    'Little Falls, Randall, Pierz, Buckman, Rice, Royalton and Bowlus, in Central Time',
  'Mille Lacs and Foley':
    'Onamia, Wahkon, Hillman, Foreston, Milaca, Mora, Foley, Gilman, Duelm and nearby, in Central Time',
  'Elk River and Cambridge':
    'Elk River, Becker, Big Lake, Clear Lake, Princeton, Cambridge and Isanti, in Central Time',
  'Sauk Centre and Belgrade':
    'Sauk Centre, Elrosa, Belgrade, Brooten, Long Prairie, Grey Eagle, Swanville, Browerville and Clarissa, in Central Time',
  'Alexandria and Morris':
    'Alexandria, Osakis, Brandon, Glenwood, Villard, Elbow Lake, Herman, Kensington, Morris, Chokio, Browns Valley, Wheaton and nearby, in Central Time',
  'Fergus Falls and Wadena':
    'Fergus Falls, Pelican Rapids, Battle Lake, Henning, Parkers Prairie, Perham, Dent, Wadena, Staples, Motley, Bertha, Breckenridge and nearby, in Central Time',
  'Duluth and Pine City':
    'Duluth, Proctor, Cloquet, Carlton, Moose Lake, Hinckley, Pine City, Two Harbors, Silver Bay, Grand Marais, Grand Portage and nearby, in Central Time',
  'Iron Range and Ely':
    'Hibbing, Chisholm, Virginia, Eveleth, Aurora, Ely, Tower, Cook, Nashwauk, Coleraine, International Falls and nearby, in Central Time',
  'Grand Rapids and Bigfork':
    'Grand Rapids, Cohasset, Deer River, Bigfork, Squaw Lake, Northome, Cass Lake, Remer, Longville and Floodwood, in Central Time',
  'Brainerd and Crosslake':
    'Brainerd, Baxter, Deerwood, Garrison, Crosslake, Emily, Aitkin, McGregor, Nisswa, Pequot Lakes, Pine River, Hackensack, Walker and nearby, in Central Time',
  'Bemidji and Park Rapids':
    'Bemidji, Park Rapids, Nevis, Laporte, Bagley, Blackduck, Kelliher, Red Lake and nearby, in Central Time',
  'Moorhead and Detroit Lakes':
    'Moorhead, Dilworth, Hawley, Barnesville, Detroit Lakes, Frazee, Mahnomen, White Earth, Waubun, Ada, Twin Valley, Halstad and nearby, in Central Time',
  'Crookston and Thief River':
    'Crookston, East Grand Forks, Red Lake Falls, Fosston, Thief River Falls, Warren, Hallock, Roseau, Warroad, Baudette and nearby, in Central Time',
  'Des Moines': 'Des Moines and Urbandale, in Central Time',
  'West Des Moines and Ankeny':
    'West Des Moines, Waukee, Adel, Granger, Ankeny, Altoona, Elkhart, Carlisle, Norwalk, Indianola, Milo, Winterset and nearby, in Central Time',
  'Council Bluffs and Harlan':
    'Council Bluffs, Carter Lake, Glenwood, Missouri Valley, Logan, Woodbine, Dunlap, Harlan, Earling, Westphalia, Avoca, Neola and nearby, in Central Time',
  'Atlantic and Guthrie Center':
    'Atlantic, Anita, Audubon, Exira, Massena, Greenfield, Adair, Stuart, Guthrie Center, Panora, Bayard and Perry, in Central Time',
  'Creston and Red Oak':
    'Creston, Corning, Lenox, Mount Ayr, Osceola, Chariton, Leon, Corydon, Red Oak, Clarinda, Shenandoah, Hamburg and nearby, in Central Time',
  'Davenport and Clinton':
    'Davenport, Bettendorf, LeClaire, Clinton, Camanche, DeWitt, Tipton, West Branch, Wilton, Muscatine, West Liberty, Columbus Junction and nearby, in Central Time',
  'Iowa City and Grinnell':
    'Iowa City, Coralville, Solon, Oxford, Williamsburg, Marengo, Victor, Brooklyn, Grinnell, Colfax, Pella, Knoxville and nearby, in Central Time',
  'Burlington and Ottumwa':
    'Burlington, Mount Pleasant, West Point, Fort Madison, Keokuk, Fairfield, Washington, Riverside, Sigourney, Oskaloosa, Ottumwa, Albia, Centerville and nearby, in Central Time',
  'Sioux City and the northwest':
    'Sioux City, Le Mars, Sioux Center, Sheldon, Spirit Lake, Spencer, Estherville, Algona, Storm Lake, Fort Dodge, Boone, Carroll, Denison, Onawa and nearby, in Central Time',
  'Kansas City, Missouri':
    'Kansas City, Gladstone, Grandview, Liberty, Kearney, Excelsior Springs, Smithville, Platte City and Weston, in Central Time',
  'Lee’s Summit and Clinton':
    'Independence, Blue Springs, Lee’s Summit, Belton, Harrisonville, Pleasant Hill, Higginsville, Lexington, Warrensburg, Holden, Clinton, Butler, Nevada and nearby, in Central Time',
  'St. Joseph and Chillicothe':
    'St. Joseph, Savannah, Maryville, Tarkio, Stanberry, Bethany, Princeton, Trenton, Gallatin, Cameron, Plattsburg, Chillicothe, Carrollton, Richmond and nearby, in Central Time',
  'St. Louis': 'Churches in the city of St. Louis, in Central Time',
  'Florissant and Overland':
    'Florissant, Ferguson, Overland, Normandy and Bissell Hills, in Central Time',
  'Clayton and Chesterfield':
    'Clayton, Richmond Heights, Brentwood, Ladue, University City, Creve Coeur, Maryland Heights, Chesterfield, Manchester, Ballwin, Ellisville, Wildwood and Eureka, in Central Time',
  'Kirkwood and Mehlville':
    'Kirkwood, Webster Groves, Des Peres, Sunset Hills, Crestwood, Affton, Shrewsbury, Green Park, Lemay, Mattese, Oakville and nearby, in Central Time',
  'St. Charles and O’Fallon':
    'St. Charles, St. Peters, Cottleville, O’Fallon, Dardenne Prairie, Lake Saint Louis, Wentzville, Flint Hill, St. Paul, Portage des Sioux, New Melle and Josephville, in Central Time',
  'Washington and Troy':
    'Washington, New Haven, Union, St. Clair, Sullivan, Gerald, Pacific, Catawissa, Augusta, Dutzow, Warrenton, Troy, Hawk Point, Old Monroe, Elsberry and nearby, in Central Time',
  'Festus and Arnold':
    'Arnold, Imperial, High Ridge, House Springs, Hillsboro, Crystal City, Festus and De Soto, in Central Time',
  'Farmington and Perryville':
    'Farmington, Park Hills, Bismarck, Potosi, Old Mines, Bloomsdale, Ste. Genevieve, Zell, Ozora, Perryville, Apple Creek and nearby, in Central Time',
  'Jefferson City':
    'Jefferson City, Holts Summit, Taos, Wardsville, St. Martins, Russellville, California, Tipton, St. Thomas, Meta and Osage Bend, in Central Time',
  'Hermann and Westphalia':
    'Hermann, Rhineland, Owensville, Belle, Linn, Westphalia, Loose Creek, Freeburg, Rich Fountain, Argyle, Chamois, Morrison and nearby, in Central Time',
  'Lake of the Ozarks':
    'Lake Ozark, Camdenton, Laurie, Versailles, Eldon, Mary’s Home, St. Elizabeth, St. Anthony, Climax Springs, Cole Camp, Warsaw and Hermitage, in Central Time',
  'Rolla and St. Robert':
    'Rolla, St. James, Rosati, Cuba, Bourbon, Steelville, St. Robert, Richland, Dixon, Crocker, Vienna and Brinktown, in Central Time',
  'Columbia and Mexico':
    'Columbia, Centralia, Mexico, Fulton, Mokane, Martinsburg, Laddonia, Vandalia, Montgomery City, Jonesburg, Fayette and Glasgow, in Central Time',
  'Sedalia and Marshall':
    'Sedalia, Bahner, Clifton City, Marshall, Slater, Boonville, Pilot Grove, Clear Creek, Salisbury, Brunswick and Wien, in Central Time',
  'Hannibal and Kirksville':
    'Hannibal, Palmyra, Monroe City, Canton, Kahoka, Memphis, Edina, Kirksville, Unionville, Milan, Brookfield, Marceline, Macon, Moberly, Paris, Louisiana and nearby, in Central Time',
  'Springfield, Missouri': 'Springfield, Nixa, Ozark, Billings and Marshfield, in Central Time',
  'Joplin and Neosho':
    'Joplin, Webb City, Carthage, Sarcoxie, Neosho, Seneca, Noel, Lamar and Greenfield, in Central Time',
  'Monett and Branson':
    'Monett, Pierce City, Verona, Aurora, Mount Vernon, Cassville, Shell Knob, Kimberling City, Branson and Forsyth, in Central Time',
  'Lebanon and Bolivar':
    'Lebanon, Conway, Buffalo, Bolivar, Humansville, Stockton and El Dorado Springs, in Central Time',
  'Salem and West Plains':
    'Salem, Bunker, Licking, Houston, Cabool, Mountain Grove, Mansfield, Ava, Gainesville, West Plains, Willow Springs, Mountain View, Eminence and Thayer, in Central Time',
  'Cape Girardeau and Jackson':
    'Cape Girardeau, Jackson, Scott City, Kelso, Benton, Chaffee, Oran, Advance, Leopold, Glennon, Fredericktown and Ironton, in Central Time',
  'Sikeston and Poplar Bluff':
    'Sikeston, Charleston, New Madrid, Portageville, Caruthersville, Kennett, Malden, Dexter, Poplar Bluff, Doniphan, Piedmont and Van Buren, in Central Time',
  Baltimore: 'The city of Baltimore',
  'Baltimore’s suburbs':
    'Towson, Timonium, Cockeysville, Hunt Valley, Parkton, Pikesville, Randallstown, Glyndon, Woodstock, Woodlawn, Catonsville, Arbutus, Lansdowne, Dundalk, Essex, Middle River, Rosedale, Parkville, Carney, Fullerton, Kingsville and nearby',
  'Annapolis and Glen Burnie':
    'Annapolis, Edgewater, West River, Davidsonville, Crofton, Glen Burnie, Severn, Hanover, Linthicum Heights, Millersville, Odenton, Pasadena and the east side of Laurel',
  'Columbia and Ellicott City': 'Columbia, Ellicott City, Elkridge, Clarksville and Fulton',
  'Bel Air and Aberdeen':
    'Bel Air, Abingdon, Aberdeen, Havre de Grace, Joppa, Fallston, Hickory and Pylesville',
  'Frederick and Westminster':
    'Frederick, Ijamsville, Middletown, Walkersville, Thurmont, Emmitsburg, Libertytown, Mount Airy, Eldersburg, Westminster, Taneytown and Manchester',
  'Hagerstown and Cumberland':
    'Hagerstown, Williamsport, Boonsboro, Clear Spring, Hancock, Little Orleans, Cumberland, Frostburg, Midland, Barton, Westernport, Grantsville, McHenry and Oakland',
  'Northwest DC': 'Northwest Washington, Georgetown and its universities',
  'Northeast and Southeast DC':
    'Northeast, Southeast and Southwest Washington, Capitol Hill, Brookland and the national shrines',
  'Bethesda and Rockville':
    'Bethesda, Garrett Park, Potomac, Rockville, Derwood, Gaithersburg, Germantown, Darnestown, Poolesville, Barnesville and Damascus, in Maryland',
  'Silver Spring and Wheaton':
    'Silver Spring, Wheaton, Kensington, Takoma Park, Burtonsville and Olney, in Maryland',
  'Prince George’s County':
    'Bowie, Mitchellville, Largo, Upper Marlboro, Laurel, Beltsville, Greenbelt, College Park, Hyattsville, Riverdale Park, Lanham, Cheverly, Suitland, Oxon Hill, Fort Washington, Clinton, Brandywine and nearby, in Maryland',
  'Southern Maryland':
    'Waldorf, La Plata, Port Tobacco, Indian Head, Mechanicsville, Leonardtown, Hollywood, Lexington Park, Ridge, Prince Frederick, Owings, North Beach, Solomons and nearby',
  'Wilmington, Delaware': 'Wilmington, Claymont, Greenville and Hockessin',
  'Newark and Middletown': 'Newark, Bear, New Castle, Delaware City and Middletown',
  'Dover and the beaches':
    'Dover, Smyrna, Harrington, Milford, Georgetown, Millsboro, Seaford, Lewes, Rehoboth Beach, Bethany Beach and Frankford',
  'Maryland’s Eastern Shore':
    'Elkton, North East, Perryville, Rising Sun, Chesapeake City, Galena, Chestertown, Centreville, Chester, Easton, St. Michaels, Cambridge, Salisbury, Berlin, Ocean City, Pocomoke City and nearby, in Maryland',
  Buffalo: 'The city of Buffalo',
  'Buffalo’s northern suburbs':
    'Amherst, Snyder, Williamsville, Getzville, Swormville, Clarence, Akron, Kenmore, Tonawanda, North Tonawanda and Grand Island',
  'Cheektowaga and Lancaster': 'Cheektowaga, Sloan, Depew, Lancaster, Bowmansville and Alden',
  'Buffalo’s southern suburbs':
    'Lackawanna, West Seneca, Orchard Park, Elma, East Aurora, Hamburg, Lake View, Angola, Eden, Boston, Holland, Springville and nearby',
  'Niagara Falls and Lockport':
    'Niagara Falls, Lewiston, Youngstown, Ransomville, Wilson, Newfane, Barker, Lockport and Pendleton',
  'Batavia and Medina':
    'Batavia, LeRoy, Bergen, Oakfield, Medina, Albion, Holley, Attica, Varysburg, Warsaw, Pavilion and Arcade',
  'Jamestown and Dunkirk':
    'Dunkirk, Fredonia, Silver Creek, Westfield, Mayville, Clymer, Bemus Point, Lakewood and Jamestown',
  'Olean and Wellsville':
    'Olean, Allegany, St. Bonaventure, Salamanca, Randolph, Gowanda, Ellicottville, Franklinville, Cuba, Belmont, Belfast, Fillmore, Canaseraga, Alfred and Wellsville',
  'Rochester, New York': 'The city of Rochester and its universities',
  'Rochester’s suburbs':
    'Irondequoit, Greece, Gates, Chili, Brighton, Henrietta, Pittsford, Penfield, Webster, Fairport, East Rochester, Mendon, Honeoye Falls, Scottsville, Churchville, Spencerport, Brockport, Hamlin and Hilton',
  'Geneseo and Dansville':
    'Caledonia, Avon, Lima, Livonia, Geneseo, Retsof, Leicester, Piffard, Mt. Morris, Nunda, Dansville, Perkinsville, Wayland and Cohocton',
  'Wayne County, New York':
    'Macedon, Palmyra, Newark, Lyons, Clyde, Ontario, Sodus, Wolcott and Red Creek',
  'Geneva and Canandaigua':
    'Victor, Canandaigua, Bloomfield, Honeoye, Naples, Shortsville, Clifton Springs, Phelps, Geneva, Penn Yan, Waterloo, Seneca Falls, Ovid and Interlaken',
  'Auburn and Ithaca':
    'Auburn, Weedsport, Cato, Moravia, Union Springs, King Ferry, Aurora, Groton, Freeville, Lansing, Ithaca and Trumansburg',
  'Elmira and Corning':
    'Elmira, Horseheads, Pine City, Corning, Campbell, Addison, Bradford, Bath, Hammondsport, Prattsburgh, Hornell, Rexville, Watkins Glen, Odessa, Waverly, Owego, Newark Valley and Apalachin',
}
