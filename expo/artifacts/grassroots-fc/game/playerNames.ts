import type { Random } from './types';
import { choose } from './random';

export const FIRST_NAMES=[...new Set(`Aaron|Aiden|Aidan|Alastair|Albert|Alfie|Alistair|Allan|Alex|Alexander|Amir|Amos|Andre|Andrew|Anthony|Archie|Arlo|Arthur|Ashton|Austin
Bailey|Barry|Beau|Ben|Benjamin|Blake|Bobby|Bradley|Brandon|Brendan|Brian|Brodie|Callum|Cameron|Carl|Carter|Cian|Charlie|Christopher|Cole
Conor|Connor|Corey|Craig|Curtis|Daniel|Darren|David|Declan|Dominic|Dylan|Eddie|Edward|Elliot|Ellis|Ethan|Evan|Ewan|Faris|Felix
Finlay|Finley|Finn|Fraser|Freddie|Gabriel|George|Gerard|Harry|Harvey|Hayden|Henry|Hugo|Ibrahim|Idris|Isaac|Isaiah|Jack|Jacob|James
Jamie|Jasper|Jay|Jenson|Joe|Joel|John|Jonathan|Jordan|Joseph|Josh|Joshua|Jude|Kade|Kai|Kamil|Kian|Kieran|Kyle|Leon
Liam|Logan|Louis|Luca|Lucas|Luke|Malik|Marcus|Mason|Matthew|Max|Michael|Milo|Morgan|Nathan|Nathaniel|Noah|Noel|Oliver|Omar
Oscar|Owen|Pablo|Patrick|Paul|Peter|Rafael|Reece|Rhys|Riley|Robert|Rory|Ruben|Ryan|Sam|Samuel|Sean|Seb|Sebastian|Seth
Shane|Sonny|Stanley|Stephen|Steven|Thomas|Toby|Tom|Tyler|William|Zach|Zain|Yusuf|Tariq|Kofi|Kwame|Bruno|Diego|Mateo|Nico
Elias|Emil|Erik|Lars|Niall|Niko|Sami|Tobias|Ivo|Dante|Kaito|Yuri|Hamza|Farhan|Arjun|Anwar|Akeem|Taj|Ayaan|Bilal
Abdul|Abdi|Ahmed|Ari|Ashwin|Bashir|Chukwu|Darius|Emeka|Femi|Hassan|Ismail|Jamal|Karim|Kareem|Khalid|Musa|Olu|Rayan|Reuben
Sanjay|Tayo|Tunde|Usman|Zubair|Huw|Iestyn|Eoghan|Cillian|Conal|Finbar|Lorcan|Darragh|Lachlan|Ruaridh|Tadhg|Caelan|Euan|Eoin|Alec
Albie|Alf|Antony|Aran|Ari|Barney|Benedict|Billy|Blaine|Bryn|Calum|Cassian|Ciaran|Clive|Damon|Dane|Dara|Dawson|Denzel|Elliott
Emmett|Enzo|Finian|Flynn|Frankie|Gareth|Gavin|Gethin|Griffin|Hamish|Harris|Heath|Hector|Isaac|Jai|Jenson|Jonah|Kai|Keir|Kenan
Kit|Lawrence|Lee|Lennox|Lewis|Lloyd|Mack|Maddox|Marlow|Martin|Micah|Murray|Neal|Ned|Niall|Oran|Orlando|Otis|Quinn|Ralph
Remy|Rex|Robin|Rowan|Ruairi|Rufus|Sacha|Scott|Shay|Spencer|Stefan|Tate|Theo|Tristan|Vinnie|Wesley|Zac|Zayn|Zeke|Zion`.trim().split(/\s*\|\s*|\s+/))];

export const SURNAMES=[...new Set(`Abbott|Ainsworth|Aldridge|Allen|Andrews|Archer|Armstrong|Atkinson|Austin|Avery|Bailey|Bainbridge|Baker|Baldwin|Ballard|Banks|Barker|Barnes|Barrett|Barton
Baxter|Beale|Beckett|Bell|Bennett|Bentley|Berry|Bickerton|Bishop|Black|Blackwood|Blake|Bolton|Bond|Booth|Bowden|Bowen|Bradley|Branson|Briggs
Bright|Britton|Brookes|Brown|Browne|Buckley|Bull|Burke|Burnett|Burton|Byrne|Cairns|Calder|Callaghan|Campbell|Cannon|Carey|Carr|Carroll|Carter
Casey|Chambers|Chandler|Chapman|Charles|Christie|Clarke|Clayton|Clements|Clifford|Coates|Cocker|Coles|Collins|Connolly|Conway|Cook|Cooper|Copeland|Corbett
Cotter|Cox|Craig|Crawley|Cross|Cullen|Cunningham|Dalton|Daly|Daniels|Davenport|Davies|Davis|Dawson|Day|Dean|Delaney|Denton|Dixon|Doherty
Donovan|Doran|Doyle|Duffy|Dunn|Dwyer|Eaton|Edwards|Ellis|Elwood|Emmett|Evans|Everett|Farley|Farrell|Farrington|Faulkner|Ferguson|Fielding|Finch
Finley|Fisher|Fitzgerald|Fitzpatrick|Flanagan|Fletcher|Flynn|Ford|Forster|Foster|Fowler|Fox|Francis|Fraser|Frost|Gallagher|Galloway|Gannon|Gardner|Garrett
Gibbons|Gibson|Gill|Glover|Goodwin|Gordon|Gough|Graham|Grant|Gray|Green|Griffin|Griffiths|Groves|Haines|Hall|Hamilton|Hammond|Harding|Hardy
Harper|Harris|Harrison|Hart|Harvey|Hawkins|Hayes|Haynes|Healy|Heath|Hedges|Henderson|Henshaw|Hewitt|Hickey|Hill|Hobbs|Hodge|Holden|Holland
Holmes|Holt|Hope|Howard|Howe|Hughes|Humphreys|Hunter|Hurley|Hurst|Ingram|Irwin|Jackson|James|Jarvis|Jeffries|Jennings|Johnson|Johnston|Jones
Jordan|Joyce|Keane|Kearney|Kelly|Kendrick|Kennedy|Kent|Kerr|Kavanagh|Kearns|Kelley|Kendall|Kenny|Kerrigan|Kershaw|Khan|Kidd|Kilby|King
Kirk|Knight|Knowles|Lambert|Lane|Langley|Law|Lawson|Leach|Lee|Leigh|Lennox|Lewis|Lloyd|Lockwood|Long|Lowe|Lucas|Lyons|MacArthur
MacDonald|Mackenzie|Maher|Malone|Manning|Marsh|Marshall|Martin|Mason|Matthews|May|McBride|McCabe|McCarthy|McCormack|McCoy|McDonald|McDonnell|McGrath|McGuire
McIntyre|McKenna|McLean|McMahon|McNally|Meadows|Mercer|Merrick|Middleton|Miles|Mills|Mitchell|Montgomery|Moore|Morgan|Morris|Morrison|Morton|Mullen|Murphy
Murray|Nash|Neal|Newman|Nicholls|Nicholson|Nolan|Norris|Norton|O'Brien|O'Connor|O'Donnell|O'Hara|O'Neill|Oliver|Orton|Osborne|Owen|Page|Palmer
Parker|Parry|Parsons|Payne|Pearce|Pearson|Peck|Perry|Peters|Phillips|Pickering|Pike|Pollard|Powell|Pritchard|Quinn|Ramsey|Randall|Rees|Reid
Reynolds|Rhodes|Richards|Richardson|Riley|Roberts|Robertson|Robinson|Roche|Rogers|Rowe|Rowland|Russell|Ryan|Sayers|Scott|Shaw|Shelton|Short|Simpson
Sinclair|Skinner|Slater|Sloan|Smyth|Spencer|Stafford|Stanley|Stephens|Stevenson|Stewart|Stone|Sutton|Swain|Sweeney|Talbot|Tanner|Taylor|Thomas|Thompson
Thomson|Todd|Townsend|Travis|Tucker|Turner|Vaughan|Walker|Wallace|Walsh|Ward|Warner|Warren|Watson|Weaver|Webb|Wells|West|Wheeler|White
Wilcox|Williams|Williamson|Wilson|Wood|Woods|Wright|Young|Adebayo|Adesina|Afolayan|Akhtar|Ali|Appiah|Asante|Bains|Bhandari|Chaudhry|Chowdhury
Costa|Deacon|Eze|Fletcher-Smith|Fernandes|Fernandez|Gomes|Gomez|Haddad|Iqbal|Jansen|Kaur|Khan|Kowalski|Malik|Mensah|Moretti|Nair|Okafor|Osei
Patel|Pereira|Quaye|Reddy|Saeed|Salim|Sharma|Singh|Smit|Solberg|Svensson|Tanaka|Uddin|Vasquez|Wang|Yeboah|Zoric|Ahmed|Anwar|Bello
Chukwu|Dube|Figueroa|Ghani|Hussain|Javed|Khalil|Moyo|Nadeem|Osman|Quinnell|Rahman|Sato|Shah|Tariq|Valdez|Yilmaz|Zaman|Aarons|Alderton
Ashby|Baines|Bancroft|Barlow|Barrett|Bates|Baxendale|Beck|Bedford|Benson|Birch|Blundell|Blythe|Bramwell|Bray|Brierley|Brock|Brooks|Browne|Burns
Calvert|Carver|Cavendish|Chester|Churchill|Cobb|Collier|Compton|Conrad|Corley|Crawford|Crosby|Darby|Darlington|Devereux|Digby|Drake|Easton|Elliott|Elton
Fairfax|Fenton|Finchley|Fleetwood|Fletcher|Foley|Frampton|Garnett|Gates|Gibbs|Godfrey|Golding|Graves|Greenwood|Hale|Hampton|Hardwick|Hargreaves|Hawthorne|Hensley
Hobson|Hollis|Houghton|Hunt|Kirkland|Latham|Laverick|Linton|Little|Lowry|Maddox|Marwood|Mellor|Monaghan|Naylor|Oakley|Pemberton|Pennington|Pike|Prescott
Radcliffe|Rawlings|Redmond|Rothwell|Seddon|Shipley|Stanton|Stokes|Stratton|Sullivan|Thornton|Tindall|Underwood|Wainwright|Whitaker|Whitfield|Wickham|Winters|Woodward|Yates`.trim().split(/\s*\|\s*|\s+/))];

const famousFootballerNames = new Set([
  'harry kane','jude bellingham','phil foden','declan rice','bukayo saka','marcus rashford',
  'jack grealish','erling haaland','lionel messi','cristiano ronaldo','kylian mbappe',
  'mohamed salah','kevin de bruyne','wayne rooney','david beckham','steven gerrard',
  'frank lampard','alan shearer','michael owen','john terry','ashley cole','paul scholes',
  'ryan giggs','gary neville','rio ferdinand','peter crouch','gary lineker','bobby charlton',
  'george best','robbie fowler','ian wright','thierry henry','zinedine zidane',
  'robert lewandowski','karim benzema','neymar jr','andriy shevchenko',
]);

const surnameKey=(name:string)=>(name.trim().split(/\s+/).at(-1)??name)
  .normalize('NFKC').toLocaleLowerCase('en-GB').replace(/[^\p{L}\p{N}]/gu,'');

export function lastNameOf(name:string):string {
  return name.trim().split(/\s+/).at(-1)??name;
}

export function createPlayerName(
  rng:Random,
  existingPlayers:readonly {name:string}[]=[],
):string {
  const used=new Set(existingPlayers.map(player=>surnameKey(player.name)));
  const availableSurnames=SURNAMES.filter(name=>!used.has(surnameKey(name)));
  if(!availableSurnames.length)throw new Error('No unused surnames remain in the player name pool.');
  for(let attempt=0;attempt<20;attempt++) {
    const first=choose(rng,FIRST_NAMES),last=choose(rng,availableSurnames);
    if(!famousFootballerNames.has(`${first} ${last}`.toLocaleLowerCase('en-GB')))return `${first} ${last}`;
  }
  throw new Error('Unable to choose a player name that avoids a famous footballer.');
}

export function surnameKeyForName(name:string):string {
  return surnameKey(name);
}
