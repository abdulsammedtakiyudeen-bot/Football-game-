// Club squads (2026/27 season): keeper, 4 defenders, 3 midfielders, 3 attackers, 3 substitutes.
// alias is the made-up name used when "Clubs: Original" is chosen in Customise.
const RIVAL_CLUBS = [
  ["Barcelona","BAR","#a50044",85,"Catalonia Blue","Joan Garcia,Kounde,Cubarsi,Eric Garcia,Balde,Pedri,Rodri,Olmo,Lamine Yamal,Gabriel Jesus,Raphinha,Gavi,Fermin,Gordon"],
  ["Real Madrid","RMA","#f4f4f4",85,"Royal Whites","Courtois,Alexander-Arnold,Konate,Huijsen,Cucurella,Valverde,Tchouameni,Bellingham,Diomande,Mbappe,Vinicius Jr,Rodrygo,Guler,Endrick"],
  ["Man City","MCI","#6caddf",83,"Sky Harbour","Donnarumma,Nunes,Ruben Dias,Guehi,Gvardiol,Anderson,Enzo Fernandez,Foden,Semenyo,Haaland,Doku,Cherki,Ndiaye,Kovacic"],
  ["Man United","MUN","#da291c",80,"Northern Reds","Lammens,Dalot,De Ligt,Lisandro Martinez,Shaw,Mainoo,Tielemans,Bruno Fernandes,Mbeumo,Sesko,Cunha,Amad,Rashford,Mount"],
  ["Chelsea","CHE","#034694",80,"West Lions","Emi Martinez,James,Fofana,Lacroix,Colwill,Caicedo,Henderson,Palmer,Neto,Joao Pedro,Rogers,Estevao,Gittens,Welbeck"],
  ["Real Betis","BET","#0b8f4d",77,"Green Wave","Valles,Bellerin,Llorente,Natan,Firpo,Roca,Fornals,Isco,Antony,Cucho,Abde,Lo Celso,Parrott,Riquelme"],
  ["Arsenal","ARS","#ef0107",84,"Cannon Town","Raya,Timber,Saliba,Gabriel,Calafiori,Zubimendi,Rice,Odegaard,Saka,Gyokeres,Eze,Havertz,Merino,Madueke"],
  ["Liverpool","LIV","#8f1030",82,"Mersey Flames","Alisson,Frimpong,Araujo,Van Dijk,Kerkez,Gravenberch,Mac Allister,Wirtz,Gakpo,Isak,Barcola,Ekitike,Szoboszlai,Ngumoha"]
].map(([real,abbr,kit,str,alias,squad]) => ({real, realAbbr:abbr, name:real, abbr, kit, str, alias, players:squad.split(",")}));
const STARS = ["Lamine Yamal","Mbappe","Haaland","Vinicius Jr","Bellingham","Pedri","Raphinha","Saka","Rice","Palmer","Isak","Wirtz"];
const SPARE = ["Ofori","Danso","Appiah","Owusu","Addo","Tetteh","Sarpong","Bawa","Lamptey","Quaye","Nkrumah","Boadu","Ansah","Kyei"];

function useClubNames(real) {
  RIVAL_CLUBS.forEach(c => {
    c.name = real ? c.real : c.alias;
    c.abbr = real ? c.realAbbr : c.alias.split(" ").map(w => w[0]).join("");
    c.squad = real ? c.players : SPARE;
  });
}
useClubNames(true);
CLUBS.splice(1, CLUBS.length-1, ...RIVAL_CLUBS.slice(0,5));
