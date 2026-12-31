p='/home/user/check/build.py';s=open('/mnt/project-files/prism-chess-1.3/quests/the-castle/source/both-stages/before-thrones/build.py').read()
def r(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:110]); s=s.replace(a,b)
def cut(a,b,new):
    global s
    assert s.count(a)==1,(s.count(a),a[:90]); i=s.index(a);j=s.index(b,i);s=s[:i]+new+s[j:]
# --- first screen and menu
cut("const LEVEL = {","const STAGES",'''const LEVEL = { easy: ["Easy", "The sorcerer slips a lot, and the sun goes down slowly.", "On Easy the sorcerer slips a lot, and the sun goes down slowly."], medium: ["Medium", "He thinks ahead, and there's less time until sunset.", "On Medium the sorcerer thinks ahead, and there's less time until sunset."], hard: ["Hard", "He hardly slips, and an Assassin helps him.", "On Hard the sorcerer hardly slips, and an Assassin helps him in the throne room."], impossible: ["Impossible", "He sees further, and he has 2 Assassins.", "On Impossible the sorcerer sees further ahead, and 2 Assassins help him in the throne room."] };
''')
r("({ v: 6,","({ v: 7,")
# --- what to do now
cut("  if (G.lamp) return","}\n",'''  const n = C.count(G); if (n === 2) return C.beside(G.pos[WIZ]) ? "Both lamps are lit. Tap the Wizard, then the stand" : "Both lamps are lit. Take the Wizard to the stand";
  return n ? `The ${G.sat & 8 ? "king" : "queen"} is home. Now get the ${G.sat & 8 ? "queen" : "king"} to the other throne` : list.length ? "Get the king and queen back on their thrones" : "Get the king and queen back on their thrones before sunset";
''')
r('const whose = (p, he, him) => { const n','const whose = (p, he, him) => { if (G.sat & 1 << p) return `Home. ${Cap(he)} stays on the throne, and the dark can\'t have ${him}.`; const n')
r('knocks the uncle back.", "Once the light is on the mantle, she can shoot it from up to 6 squares away, at any angle. Only stone is in the way."]','knocks the uncle back."]')
r('It gets smaller as the sun goes down.",','It gets smaller as the sun goes down.", "Once the king and the queen both sit on their thrones, he sets the prism on the stand. That wins the room.",')
r('lines: ["On gold he\'s yours to move.','lines: ["Walk him onto a throne, and he stays there on your side.", "On gold he\'s yours to move.')
r('lines: ["On gold she\'s yours to move.','lines: ["Walk her onto a throne, and she stays there on your side.", "On gold she\'s yours to move.')
cut('  mantle: { name:','  dark: { name:','''  stand: { name: "The stand", pic: () => STANDS, short: () => C.count(G) === 2 ? "Both lamps are lit. The Wizard can set the prism here now." : "The Prism of Light goes here, once both lamps are lit.", lines: ["Get the king and the queen onto the 2 thrones. A lamp lights for each of them.", "Then take the Wizard to any square beside the stand, and he sets the prism on it. That wins the room.", "The prism makes the light that's there stronger, so it needs the sun. Once the sun is down, it's too late."] },
  throne: { name: "The thrones", pic: () => SEAT, short: () => ["Walk the king and the queen here while they're yours.", `Walk the ${G.sat & 8 ? "queen" : "king"} to the other one.`, "Both are home."][C.count(G)], lines: ["Walk the king onto one throne and the queen onto the other. It doesn't matter which.", "Whoever sits stays there, on your side. The dark can't have them, and nobody can strike them.", "A lamp lights beside each throne that's taken."] },
''')
r('const FIRST = () => stage === 1 ? "mantle" : "dark";','const FIRST = () => stage === 2 ? "dark" : C.count(G) === 2 ? "stand" : "throne";')
# --- drawing
r('$("mantle").innerHTML = LIGHT("translate(50 48) scale(1.7)");','ROOM_ART') if '$("mantle").innerHTML' in s else None
r('men[WIZ].querySelector(".prism").style.opacity = G.lamp ? 0 : 1;','men[WIZ].querySelector(".prism").style.opacity = stage === 1 && G.home ? 0 : 1;')
open(p,'w').write(s)
