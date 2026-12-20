/* Blitz Grade starter subjects: built-in material so a new player can study more than one math unit
   before anyone uploads anything. Works in the browser (after questions.js) and in Node (require).
   Two kinds:
   - generator subjects (like Math): fresh numbers every time
   - starter packs: fixed questions in the same shape as an upload, ids start with "st-"
   To add one, add a pack to PACKS below; questions.test.js checks every item still makes a fair question. */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(require('./questions.js')); else root.STARTER = factory(root.QB); })(typeof self !== 'undefined' ? self : this, function (QB) {
  const { R, pick, shuffle, mc, CAT, SUBJECTS } = QB;
  const neg = n => (n < 0 ? `(${n})` : String(n)).replace('-', '−');
  const num = n => String(n).replace('-', '−');

  /* ---------- Math: integers and order of operations (fresh numbers every time) ---------- */
  const near = (x, ...more) => [x + 1, x - 1, -x, ...more];
  const INT = {
    iadd() {
      const a = R(-15, 15) || 4, b = R(-15, 15) || -6, sub = Math.random() < 0.5, ans = sub ? a - b : a + b;
      const show = `${num(a)} ${sub ? '−' : '+'} ${neg(b)}`;
      return mc('iadd', 'Work it out', show, num(ans), near(ans, sub ? a + b : a - b, -(a) + b).map(num),
        sub ? `Subtracting a number is adding its opposite: ${num(a)} + ${neg(-b)} = ${num(ans)}.` : `${num(a)} + ${neg(b)} = ${num(ans)}. Signs differ? Subtract and keep the sign of the bigger number.`);
    },
    imul() {
      const a = R(-12, 12) || 3, b = R(-12, 12) || -4, div = Math.random() < 0.5;
      if (div) {
        const p = a * b, ans = a;
        return mc('imul', 'Work it out', `${num(p)} ÷ ${neg(b)}`, num(ans), [-ans, ans + 1, ans - 1, b].map(num),
          `${num(p)} ÷ ${neg(b)} = ${num(ans)}. Same signs give a positive answer; different signs give a negative one.`);
      }
      const ans = a * b;
      return mc('imul', 'Work it out', `${num(a)} × ${neg(b)}`, num(ans), [-ans, ans + a, ans - b, a + b].map(num),
        `${num(a)} × ${neg(b)} = ${num(ans)}. Same signs give a positive answer; different signs give a negative one.`);
    },
    ops() {
      const f = pick([
        () => { const a = R(2, 12), b = R(2, 9), c = R(2, 9); return { show: `${a} + ${b} × ${c}`, ans: a + b * c, wrong: [(a + b) * c, a + b + c, a * b + c], why: `Multiply first: ${b} × ${c} = ${b * c}, then ${a} + ${b * c} = ${a + b * c}.` }; },
        () => { const a = R(2, 9), b = R(2, 9), c = R(2, 6); return { show: `(${a} + ${b}) × ${c}`, ans: (a + b) * c, wrong: [a + b * c, a * c + b, (a + b) + c], why: `Parentheses first: ${a} + ${b} = ${a + b}, then × ${c} = ${(a + b) * c}.` }; },
        () => { const c = R(2, 6), q = R(2, 9), b = c * q, a = R(q + 1, q + 30); return { show: `${a} − ${b} ÷ ${c}`, ans: a - q, wrong: [(a - b) / c, a - b + c, a - q + 1].filter(Number.isInteger), why: `Divide first: ${b} ÷ ${c} = ${q}, then ${a} − ${q} = ${a - q}.` }; },
        () => { const a = R(2, 5), b = R(2, 9), c = R(1, 9); return { show: `${a}² + ${b} × ${c}`, ans: a * a + b * c, wrong: [a * 2 + b * c, (a * a + b) * c, a * a + b + c], why: `Exponents first: ${a}² = ${a * a}. Then multiply: ${b} × ${c} = ${b * c}. Then add: ${a * a + b * c}.` }; },
        () => { const a = R(10, 40), b = R(2, 9), c = R(2, 9), d = R(1, 9); return { show: `${a} − ${b} × ${c} + ${d}`, ans: a - b * c + d, wrong: [(a - b) * c + d, a - b * c - d, a - (b * c + d)], why: `Multiply first: ${b} × ${c} = ${b * c}. Then left to right: ${a} − ${b * c} = ${a - b * c}, then + ${d} = ${a - b * c + d}.` }; },
      ])();
      return mc('ops', 'Use the order of operations', f.show, num(f.ans), [...f.wrong, f.ans + 2, f.ans - 2, f.ans + 10].map(num), f.why);
    },
  };
  Object.assign(CAT, { iadd: 'Integers: + and −', imul: 'Integers: × and ÷', ops: 'Order of operations' });
  SUBJECTS['int'] = { name: 'Math: integers and order of operations', tiers: { easy: ['iadd'], med: ['imul', 'iadd'], hard: ['ops', 'imul'], any: ['iadd', 'imul', 'ops'] }, gen: INT, starter: true };

  /* ---------- Geography: U.S. states and capitals ---------- */
  const CAPS = [['Alabama', 'Montgomery'], ['Alaska', 'Juneau'], ['Arizona', 'Phoenix'], ['Arkansas', 'Little Rock'], ['California', 'Sacramento'], ['Colorado', 'Denver'], ['Connecticut', 'Hartford'], ['Delaware', 'Dover'], ['Florida', 'Tallahassee'], ['Georgia', 'Atlanta'], ['Hawaii', 'Honolulu'], ['Idaho', 'Boise'], ['Illinois', 'Springfield'], ['Indiana', 'Indianapolis'], ['Iowa', 'Des Moines'], ['Kansas', 'Topeka'], ['Kentucky', 'Frankfort'], ['Louisiana', 'Baton Rouge'], ['Maine', 'Augusta'], ['Maryland', 'Annapolis'], ['Massachusetts', 'Boston'], ['Michigan', 'Lansing'], ['Minnesota', 'Saint Paul'], ['Mississippi', 'Jackson'], ['Missouri', 'Jefferson City'], ['Montana', 'Helena'], ['Nebraska', 'Lincoln'], ['Nevada', 'Carson City'], ['New Hampshire', 'Concord'], ['New Jersey', 'Trenton'], ['New Mexico', 'Santa Fe'], ['New York', 'Albany'], ['North Carolina', 'Raleigh'], ['North Dakota', 'Bismarck'], ['Ohio', 'Columbus'], ['Oklahoma', 'Oklahoma City'], ['Oregon', 'Salem'], ['Pennsylvania', 'Harrisburg'], ['Rhode Island', 'Providence'], ['South Carolina', 'Columbia'], ['South Dakota', 'Pierre'], ['Tennessee', 'Nashville'], ['Texas', 'Austin'], ['Utah', 'Salt Lake City'], ['Vermont', 'Montpelier'], ['Virginia', 'Richmond'], ['Washington', 'Olympia'], ['West Virginia', 'Charleston'], ['Wisconsin', 'Madison'], ['Wyoming', 'Cheyenne']];
  // Capitals that aren't the state's biggest or best-known city: the tricky ones
  const BIG = { Illinois: 'Chicago', 'New York': 'New York City', California: 'Los Angeles', Florida: 'Miami', Texas: 'Houston', Pennsylvania: 'Philadelphia', Washington: 'Seattle', Nevada: 'Las Vegas', Kentucky: 'Louisville', Missouri: 'Kansas City', Michigan: 'Detroit', Louisiana: 'New Orleans', Oregon: 'Portland', Maryland: 'Baltimore', Alabama: 'Huntsville', Vermont: 'Burlington', Alaska: 'Anchorage', Delaware: 'Wilmington', 'South Carolina': 'Charleston', 'New Jersey': 'Newark', Kansas: 'Wichita', 'North Carolina': 'Charlotte', 'South Dakota': 'Sioux Falls', 'North Dakota': 'Fargo', Montana: 'Billings' };
  const otherCaps = (i, n = 3) => shuffle(CAPS.filter((_, j) => j !== i)).slice(0, n).map(x => x[1]);
  const GEO = {
    cap(tier) {
      const pool = tier === 'hard' ? CAPS.map((c, i) => i).filter(i => BIG[CAPS[i][0]]) : CAPS.map((_, i) => i), i = pick(pool), [st, cap] = CAPS[i];
      const wrong = BIG[st] ? [BIG[st], ...otherCaps(i, 2)] : otherCaps(i);
      const q = mc('cap', 'What is the capital?', `<span class="term">${st}</span>`, cap, wrong, `The capital of ${st} is <b>${cap}</b>.${BIG[st] ? ` ${BIG[st]} is bigger, but it isn't the capital.` : ''}`); q.txt = 1; return q;
    },
    capst() {
      const i = R(0, CAPS.length - 1), [st, cap] = CAPS[i], wrong = shuffle(CAPS.filter((_, j) => j !== i)).slice(0, 3).map(x => x[0]);
      const q = mc('capst', 'Which state has this capital?', `<span class="term">${cap}</span>`, st, wrong, `<b>${cap}</b> is the capital of ${st}.`); q.txt = 1; return q;
    },
  };
  Object.assign(CAT, { cap: 'State capitals', capst: 'Capital → state' });
  SUBJECTS['geo'] = { name: 'Geography: U.S. states and capitals', tiers: { easy: ['cap'], med: ['capst', 'cap'], hard: ['cap'], any: ['cap', 'capst'] }, gen: GEO, starter: true };

  /* ---------- fixed starter packs, the same shape as an upload ---------- */
  const T = (t, d, diff = 'easy') => ({ type: 'term', t, d, diff, why: `${t}: ${d}` });
  const Q = (q, a, wrong, why, diff = 'med') => ({ type: 'mc', q, a, wrong, why, diff });
  const TF = (s, a, why, diff = 'easy') => ({ type: 'tf', s, a, why, diff });
  const O = (prompt, items, why, diff = 'hard') => ({ type: 'order', prompt, items, why, diff });

  const PACKS = [
    { id: 'st-grammar', subject: 'Grammar', title: 'Parts of speech', items: [
      T('Noun', 'A person, place, thing or idea'), T('Verb', 'An action or state of being word'), T('Adjective', 'A word that describes a noun or pronoun'),
      T('Adverb', 'A word that describes a verb, adjective or another adverb, often telling how, when or where'), T('Pronoun', 'A word that takes the place of a noun'),
      T('Preposition', 'A word that shows how a noun relates to another word, like in, on, under or between'), T('Conjunction', 'A word that joins words or groups of words, like and, but or or'),
      T('Interjection', 'A word that shows strong feeling, like Wow! or Ouch!'), T('Subject', 'Who or what the sentence is about', 'med'), T('Predicate', 'The part of a sentence that tells what the subject does or is', 'med'),
      Q("In 'The dog ran quickly,' what part of speech is 'quickly'?", 'Adverb', ['Adjective', 'Verb', 'Noun'], "'Quickly' tells how the dog ran, so it describes a verb: an adverb.", 'easy'),
      Q("In 'She found a shiny coin,' what part of speech is 'shiny'?", 'Adjective', ['Adverb', 'Noun', 'Verb'], "'Shiny' describes the noun 'coin'.", 'easy'),
      Q("In 'The cat hid under the bed,' what part of speech is 'under'?", 'Preposition', ['Adverb', 'Conjunction', 'Verb'], "'Under' links 'hid' to 'the bed' and shows where: a preposition.", 'med'),
      Q("In 'Marcus and Lily ate lunch,' what part of speech is 'and'?", 'Conjunction', ['Preposition', 'Pronoun', 'Adverb'], "'And' joins two nouns: a conjunction.", 'easy'),
      Q("In 'They cheered loudly,' what part of speech is 'They'?", 'Pronoun', ['Noun', 'Adjective', 'Verb'], "'They' takes the place of the names of the people cheering.", 'easy'),
      Q("In 'Wow, that was close!' what part of speech is 'Wow'?", 'Interjection', ['Adverb', 'Conjunction', 'Noun'], "'Wow' shows strong feeling: an interjection.", 'easy'),
      Q("In 'Honesty matters,' what part of speech is 'honesty'?", 'Noun', ['Adjective', 'Verb', 'Adverb'], "'Honesty' is an idea, and ideas are nouns.", 'med'),
      Q("In 'The team seems tired,' what kind of verb is 'seems'?", 'Linking verb', ['Action verb', 'Helping verb', 'Adverb'], "'Seems' links the subject to a word that describes it ('tired'). It shows no action.", 'hard'),
      Q("In 'We are going to the game,' what kind of verb is 'are'?", 'Helping verb', ['Linking verb', 'Action verb', 'Preposition'], "'Are' helps the main verb 'going'.", 'hard'),
      Q("What is the subject of 'The tall boy in the red shirt threw the ball'?", 'The tall boy in the red shirt', ['threw the ball', 'the ball', 'the red shirt'], 'The sentence is about the boy, so he is the subject.', 'med'),
      Q("Which word is an adverb in 'Yesterday we played outside'?", 'outside', ['we', 'played', 'Yesterday we'], "'Outside' tells where we played. ('Yesterday' is an adverb too, telling when.)", 'hard'),
      Q("Which sentence uses 'their' correctly?", 'The players packed their bags.', ['Their going to the game.', 'Put the bags over their.', "Their is the coach's whistle."], "'Their' shows that something belongs to them.", 'med'),
      Q("Which sentence uses 'its' correctly?", 'The team won its first game.', ["Its going to rain.", "Its a great day.", "Its been fun."], "'Its' shows belonging. 'It's' means 'it is' or 'it has'.", 'med'),
      Q("Which is a complete sentence?", 'The coach blew the whistle.', ['After the game ended.', 'Running down the field.', 'Because we won.'], 'A complete sentence has a subject and a predicate and makes sense alone.', 'hard'),
      TF("'Run' can be a noun or a verb, depending on how it's used.", true, "'Go for a run' (noun) and 'I run fast' (verb).", 'med'),
      TF('An adjective describes a verb.', false, 'Adjectives describe nouns and pronouns. Adverbs describe verbs.'),
      TF("'Happily' is an adverb.", true, "It tells how something was done. Many adverbs end in -ly."),
    ] },
    { id: 'st-ela', subject: 'English', title: 'Figurative language and story terms', items: [
      T('Simile', 'A comparison using like or as'), T('Metaphor', 'A comparison that says one thing is another, without like or as'),
      T('Personification', 'Giving human qualities to something that is not human'), T('Hyperbole', 'A big exaggeration for effect'),
      T('Onomatopoeia', 'A word that sounds like the noise it names, like buzz or boom'), T('Alliteration', 'Repeating the same first sound in words close together'),
      T('Idiom', 'A saying whose meaning is different from its exact words'), T('Imagery', 'Words that appeal to the five senses'),
      T('Theme', "The story's message or lesson about life", 'med'), T('Protagonist', 'The main character', 'med'), T('Antagonist', 'The character or force working against the main character', 'med'),
      T('Setting', 'Where and when a story takes place'), T('Conflict', 'The problem or struggle in a story', 'med'), T('Climax', 'The turning point, the moment of greatest tension', 'med'),
      T('Foreshadowing', 'Hints about what will happen later in a story', 'hard'), T('Flashback', 'A scene that goes back to something that happened earlier', 'hard'),
      T('First-person point of view', 'The narrator is a character and uses I or we', 'hard'), T('Third-person point of view', 'The narrator is outside the story and uses he, she or they', 'hard'),
      Q("Which device is used in 'The wind whispered through the trees'?", 'Personification', ['Simile', 'Hyperbole', 'Onomatopoeia'], 'Wind cannot really whisper. Giving it a human action is personification.', 'easy'),
      Q("Which device is used in 'Her smile was as bright as the sun'?", 'Simile', ['Metaphor', 'Personification', 'Alliteration'], "It compares using 'as', so it's a simile.", 'easy'),
      Q("Which device is used in 'The classroom was a zoo'?", 'Metaphor', ['Simile', 'Hyperbole', 'Idiom'], "It says the classroom IS a zoo, with no 'like' or 'as': a metaphor.", 'med'),
      Q("Which device is used in 'I've told you a million times'?", 'Hyperbole', ['Metaphor', 'Simile', 'Personification'], 'A million is a huge exaggeration: hyperbole.', 'easy'),
      Q("Which device is used in 'Sally sells seashells by the seashore'?", 'Alliteration', ['Onomatopoeia', 'Simile', 'Imagery'], "Many words start with the same 's' sound.", 'easy'),
      Q("Which device is used in 'The bacon sizzled in the pan'?", 'Onomatopoeia', ['Alliteration', 'Metaphor', 'Hyperbole'], "'Sizzled' sounds like the noise it names.", 'med'),
      Q("What does the idiom 'It's raining cats and dogs' mean?", "It's raining very hard", ['Animals are falling', "It's about to rain", 'The weather is nice'], 'An idiom means something different from its exact words.', 'med'),
      Q("A story is told by a narrator who says 'I couldn't believe my eyes.' What point of view is it?", 'First person', ['Second person', 'Third person', 'Omniscient'], "The narrator uses 'I', so it is first person.", 'hard'),
      Q('In a story, a hero fights a dragon. What kind of conflict is it?', 'Character against character (or creature)', ['Character against self', 'Character against nature', 'Character against society'], 'The hero struggles against another being.', 'hard'),
      Q('A girl must decide whether to tell the truth. What kind of conflict is it?', 'Character against self', ['Character against nature', 'Character against society', 'Character against technology'], 'The struggle is inside her own mind.', 'hard'),
      O('Parts of a plot', ['Exposition', 'Rising action', 'Climax', 'Falling action', 'Resolution'], 'A plot starts with the exposition, builds through rising action to the climax, then falls to the resolution.'),
      TF('A simile uses like or as.', true, "That's what makes it a simile and not a metaphor."),
      TF('The theme of a story is the same as its topic.', false, "The topic is what it's about (friendship). The theme is the message (true friends stick by you).", 'med'),
    ] },
    { id: 'st-science', subject: 'Science', title: 'Cells and ecosystems', items: [
      T('Cell', 'The smallest unit of life'), T('Nucleus', "The control center of the cell, holding its DNA"), T('Cell membrane', 'The thin layer around a cell that controls what goes in and out'),
      T('Cell wall', 'A stiff layer outside the membrane of plant cells that gives support', 'med'), T('Chloroplast', 'The part of a plant cell where photosynthesis happens', 'med'),
      T('Mitochondria', "The cell parts that release energy from food: the cell's powerhouse", 'med'), T('Cytoplasm', 'The jelly-like fluid inside a cell that holds its parts', 'med'),
      T('Photosynthesis', 'How plants use sunlight, water and carbon dioxide to make food (sugar) and oxygen'), T('Producer', 'A living thing that makes its own food, like a plant'),
      T('Consumer', 'A living thing that eats other living things for energy'), T('Decomposer', 'A living thing that breaks down dead things, like fungi and bacteria'),
      T('Ecosystem', 'All the living and nonliving things in an area and how they interact', 'med'), T('Habitat', 'The place where a plant or animal naturally lives'),
      T('Adaptation', 'A trait that helps a living thing survive in its environment', 'med'), T('Herbivore', 'An animal that eats only plants'), T('Carnivore', 'An animal that eats only other animals'),
      T('Omnivore', 'An animal that eats both plants and animals'), T('Food web', 'All the connected food chains in an ecosystem', 'hard'),
      Q('Which part of a cell controls its activities?', 'Nucleus', ['Cell membrane', 'Cytoplasm', 'Cell wall'], 'The nucleus holds the DNA and acts as the control center.', 'easy'),
      Q('Which cell part is found in plant cells but not animal cells?', 'Chloroplast', ['Nucleus', 'Mitochondria', 'Cell membrane'], 'Chloroplasts (and cell walls) are in plant cells. Animal cells have none.', 'med'),
      Q('What gas do plants give off during photosynthesis?', 'Oxygen', ['Carbon dioxide', 'Nitrogen', 'Hydrogen'], 'Plants take in carbon dioxide and give off oxygen.', 'easy'),
      Q('What gas do plants take in for photosynthesis?', 'Carbon dioxide', ['Oxygen', 'Nitrogen', 'Helium'], 'Plants use carbon dioxide, water and sunlight to make sugar.', 'med'),
      Q('In a food chain, what is grass?', 'A producer', ['A consumer', 'A decomposer', 'A predator'], 'Grass makes its own food from sunlight.', 'easy'),
      Q('Which of these is a decomposer?', 'Mushroom', ['Rabbit', 'Oak tree', 'Hawk'], 'Mushrooms are fungi, which break down dead things.', 'med'),
      Q('Where does almost all the energy in a food chain start?', 'The sun', ['The soil', 'Water', 'Decomposers'], 'Producers capture energy from sunlight, and it passes up the chain.', 'med'),
      Q('A bear eats berries and fish. What is it?', 'An omnivore', ['An herbivore', 'A carnivore', 'A producer'], 'It eats both plants and animals.', 'easy'),
      Q("A cactus stores water in its thick stem. What is this an example of?", 'An adaptation', ['A habitat', 'A food chain', 'Photosynthesis'], 'Storing water helps the cactus survive in the desert.', 'med'),
      Q('Which is a nonliving part of an ecosystem?', 'Sunlight', ['Bacteria', 'Moss', 'Earthworms'], 'Sunlight, water, soil and air are nonliving parts.', 'hard'),
      O('Levels of organization in the body, smallest to largest', ['Cell', 'Tissue', 'Organ', 'Organ system', 'Organism'], 'Cells form tissues, tissues form organs, organs form organ systems, and systems make up the organism.'),
      O('A food chain, from where the energy starts', ['Sun', 'Grass', 'Grasshopper', 'Frog', 'Snake'], 'Energy goes from the sun to the producer (grass) and then up to each consumer that eats the one before it.'),
      TF('All living things are made of cells.', true, 'This is one of the main ideas of cell theory.'),
      TF('Animal cells have a cell wall.', false, 'Only plant cells (and some others, like fungi and bacteria) have cell walls.', 'med'),
      TF('Decomposers return nutrients to the soil.', true, 'Breaking down dead things puts nutrients back for plants to use.', 'med'),
    ] },
    { id: 'st-civics', subject: 'Social Studies', title: 'U.S. government', items: [
      T('Legislative branch', 'Congress, which makes the laws'), T('Executive branch', 'The President and departments, which carry out the laws'), T('Judicial branch', 'The courts, which decide what the laws mean'),
      T('Constitution', 'The plan for the U.S. government and its highest law'), T('Bill of Rights', 'The first ten amendments to the Constitution'),
      T('Amendment', 'A change or addition to the Constitution', 'med'), T('Veto', "The President's power to reject a bill passed by Congress", 'med'),
      T('Checks and balances', 'Each branch can limit the power of the other branches', 'med'), T('Federalism', 'Power is shared between the national and state governments', 'hard'),
      T('Democracy', 'Government by the people, who vote', 'easy'), T('Citizen', 'A legal member of a country'),
      Q('Which branch makes the laws?', 'Legislative', ['Executive', 'Judicial', 'Military'], 'Congress, the legislative branch, makes laws.', 'easy'),
      Q('Which branch is led by the President?', 'Executive', ['Legislative', 'Judicial', 'State'], 'The President leads the executive branch.', 'easy'),
      Q('What are the two parts of Congress?', 'The Senate and the House of Representatives', ['The Senate and the Supreme Court', 'The House and the Cabinet', 'The President and the Senate'], 'Congress has two houses: the Senate and the House.', 'med'),
      Q('How many senators does each state have?', '2', ['1', '4', 'It depends on population'], 'Every state has 2 senators, so there are 100.', 'med'),
      Q('How many justices sit on the Supreme Court?', '9', ['7', '12', '50'], 'The Supreme Court has 9 justices.', 'med'),
      Q('How long is a President’s term?', '4 years', ['2 years', '6 years', '8 years'], 'A term is 4 years, and a President can be elected at most twice.', 'easy'),
      Q('How long is a senator’s term?', '6 years', ['2 years', '4 years', 'For life'], 'Senators serve 6-year terms.', 'hard'),
      Q('How long is a term in the House of Representatives?', '2 years', ['4 years', '6 years', '1 year'], 'Representatives serve 2-year terms.', 'hard'),
      Q('Which amendment protects freedom of speech and religion?', 'The First Amendment', ['The Second Amendment', 'The Fifth Amendment', 'The Tenth Amendment'], 'The First Amendment protects speech, religion, the press, assembly and petition.', 'med'),
      Q('In what year was the Declaration of Independence signed?', '1776', ['1787', '1492', '1812'], 'It was adopted on July 4, 1776.', 'easy'),
      Q('Which branch can declare a law unconstitutional?', 'Judicial', ['Executive', 'Legislative', 'None of them'], 'The courts decide whether laws follow the Constitution.', 'hard'),
      Q('How can Congress override a President’s veto?', 'A two-thirds vote in both houses', ['A simple majority in the Senate', 'A Supreme Court ruling', 'A vote of the governors'], 'Two-thirds of both the House and the Senate must vote to override.', 'hard'),
      O('Founding documents, in order', ['Declaration of Independence (1776)', 'Articles of Confederation (1781)', 'Constitution signed (1787)', 'Bill of Rights added (1791)'], 'Independence came first, then the Articles, then the Constitution, then the Bill of Rights.'),
      TF('The Bill of Rights is the first ten amendments.', true, 'They were added in 1791.'),
      TF('The President makes the laws.', false, 'Congress makes the laws. The President signs or vetoes them and carries them out.', 'med'),
    ] },
  ];
  const ids = [];
  for (const pk of PACKS) { const id = QB.addPack(pk); if (id) { SUBJECTS[id].starter = true; ids.push(id); } }

  // Every built-in subject, in the order players see them
  const LIST = ['math', 'int', 'geo', ...ids];
  const isBuiltIn = id => LIST.includes(id);
  return { PACKS, LIST, isBuiltIn };
});
