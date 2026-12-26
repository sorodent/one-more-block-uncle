// Everything anyone says. After changing a line, run tools/make-voices.mjs to record it again.
import { QUESTS } from './quests.js';

export const LINES = {
  child: {
    start: ['You. The round one. You are worker forty-seven. Pick up a block.'],
    again: ['Again. But taller this time.'],
    idle: ['More blocks. More.', 'Make it taller, please.', 'I can still see the ground. Fix that.', 'It leans a little. I like it.', 'Nobody is important. The tower is important.', 'You may rest when it touches something.', 'Forty-seven. You stopped. Why?', 'That hill was in my way.', 'Do not ask what it is for.', 'I counted them. It needs more.', 'Everyone lifts. Nobody asks. Lovely.', 'It hums when you dig. Can you hear it?'],
    ghost: ['You woke something. Sit on it.'],
    wish0: ['Everyone! Bring me ground.'], wish1: ['Everyone! Bring me stone.'], wish2: ['Everyone! Bring me gold.'], wish3: ['Everyone! Bring me crystal.'],
    wish5: ['Everyone! Bring me leaves.'], wish6: ['Everyone! Bring me wood.'], wish7: ['Everyone! Bring me water. In squares.'], wish8: ['Everyone! Bring me some air.'], wish9: ['Everyone! Bring me lava. Carefully.'], wish10: ['Everyone! Bring me ice.'],
    wishDone: ['Acceptable.', 'Good. Now more.', 'The tower thanks you. I do not.'],
    chapter1: ['Good morning, neighbours. You were asleep for a very long time.'],
    chapter2: ['Do not worry about the wood. It only wants somebody to play with.'],
    chapter3: ['Forty-seven? Why does everybody have one of those dark things on the ground? I do not have one.'],
    chapter4: ['The hills were a blanket. Something is under the blanket.'],
    chapter5: ['Nearly there. Can you hear it? It is counting the blocks with me.'],
    shadow: ['Oh! It is mine! It does everything I do!'],
    shift: ['Shift over. Next shift starts now.', 'Very good. Again.', 'Look how high. Not high enough.'],
    woken: ['Another one is awake. Hand them a block.', 'Wake up, neighbour. You love lifting.'],
    pact: ['It is listening. Ask.', 'Work faster now.', 'It really likes you.'],
    collector: ['You owe it. It has come to collect.'],
    collectorGone: ['Nobody has ever sat on it before.'],
    peek: ['Do not touch the walls. Some of them are lava.', 'You may look. Then you may lift.'],
    end: ['It is perfect.'],
    putBack: ['Now, put it back.'],
    truth: ['Now it can climb out. Thank you, everyone.'],
  },
  uncle: {
    idle: ['Oh, my back! My beautiful back.', 'In my time, towers were building themselves only.', 'I only came out for milk.', 'Who has given permission for this tower?', 'I am not tired. I am resting my face.', 'Auntie will hear about this.',
      'With great belly comes great responsibility.', 'I will be back. After one tea.', 'May the force be with my knees.', 'Houston, we have a belly.', 'One does not simply lift one block.', 'To infinity! And slightly above.', 'Winter is coming, and nobody packed my sweater.', 'All is well. All is well.', 'Big big towers have small small problems.', 'The picture is not over yet, my friend.', 'Why so serious? It is only a hill.', 'I have a bad feeling about this back.', 'Forty years in the office, and now this.', 'Arre, who is in charge here? The child? Accha.'],
    full: ['Bas, bas! The belly is full.'],
    belly: ['Just one samosa. Accha, six.', 'This is not fat, beta. This is storage.', 'Uncle is very happy.'],
    tool1: ['Say hello to my little spoon!'], tool2: ['My own chappal. Now it is personal.'], tool3: ['My wife is looking for this frying pan.'],
    tool4: ['Finally, a sensible tool.'], tool5: ['A pickaxe! Mind your toes, beta.'], tool6: ['Tonight, this hill becomes roti.'], tool7: ['Arre! That is not my hand.'],
    shoes1: ['Oh ho! Very soft. Very nice.'], shoes2: ['Faster, uncle, faster!'], shoes3: ['I have not cycled since my wedding.'], shoes4: ['Now we are talking! My scooter!'], shoes5: ['Where are the brakes? Where are the brakes!'],
    pactEnd: ['Arre, what did I just do?', 'My hands were not my hands.', 'We should not make a habit of this.'],
    spooked: ['Oh ho! My blocks!', 'Arre! Get off me!'],
    settled: ['Paid in full. Kindly give me a receipt.'],
    collected: ['Hey! Put those back!'],
    struck: ['You shall not pass!', 'Take that, you big bully!'],
    tea0: ['Strong masala tea. I am twenty again!'], tea1: ['Ginger! My legs are awake.'], tea2: ['Ah, cardamom. The blocks come to me.'],
    poor: ['I left my wallet at home.', 'So expensive! In my time it was two rupees.'],
    fish: ['A fish! A real fish!'], boot: ['This is somebody\'s chappal.'], mayor: ['Mayor sahib? Is this you?'], golden: ['My precious! A golden fish!'],
    early: ['Too early. Patience, uncle.'], late: ['It got away. Story of my life.'],
    chicken: ['Got you, my friend!', 'How many chickens were there? How many?'],
    title: ['A promotion! Is there more salary? No? Accha.', 'I am the king of the world! Assistant king.'],
    peek: ['Oh ho ho! So high! Who will clean this?', 'Arre, I can see my house from here!'],
    six: ['Six! Straight out of the village!', 'Did you see that? Tell everyone.'], hit: ['Good shot, uncle.'], miss: ['The sun was in my eyes.'],
    questFailed: ['We never speak of this.'], letter: ['Come home soon. Your soup is getting cold.', 'I left the lamp on for you. Every night.', 'The baby can walk now. She walks to the door.', 'We are not angry about the money.', 'Your chair is still here.'],
    chapter1: ['I only came out for milk. Now I am in a story.'], chapter2: ['A haunted wood. Of course. Why not.'], goat: ['Come, goat. He says he has changed.'],
  },
  villager: {
    carry: ['Give it to me, brother.', 'I had a bakery once.', 'My arms are asleep, but I am not.', 'Is it morning yet?'],
    pass: ['Keep moving, forty-seven.', 'New uncle? Lift with the knees.', 'We have always been building it. I think.', 'My grandmother carried this same block.', 'Do not look at the child. Just lift.', 'Nice belly. Good storage.', 'I dreamed about stairs again.'],
    thanks: ['Thank you, uncle. Now back to work.', 'Lunch! You are a good man, forty-seven.'],
    ...Object.fromEntries(QUESTS.flatMap((q, i) => [[`quest${i}`, [q.text]], [`done${i}`, [q.done]]])),
  },
  murmur: {
    stone0: ['We did not find these hills. We made them. Every family carried stones, for forty years.'],
    stone1: ['Something under the ground was humming. It was a kind song. That was the trouble with it.'],
    stone2: ['People who heard it brought it gifts. Then their tools. Then their hands.'],
    stone3: ['So we buried the song. We piled the hills on top, and told our children they were always there.'],
    stone4: ['It cannot take. It can only ask, and lend, and write it down.'],
    stone5: ['One winter a child came home from the hill without a shadow. He has not grown since.'],
    stone6: ['If the hills are ever moved, build upward. It does not want revenge. It only wants to see the sky.'],
  },
};
// How each speaker is recorded: which KittenTTS voices, how fast, how far the pitch goes up, and how much they wobble.
export const VOICES = {
  child: { styles: ['expr-voice-5-f'], speed: 0.82, pitch: 1.42, wobble: 0.32, buzz: 0.2 },
  uncle: { styles: ['expr-voice-5-m'], speed: 0.8, pitch: 1.24, wobble: 0.26, buzz: 0.3 },
  villager: { styles: ['expr-voice-4-m', 'expr-voice-3-f', 'expr-voice-4-f', 'expr-voice-2-m', 'expr-voice-2-f', 'expr-voice-3-m'], speed: 0.84, pitch: 1.36, wobble: 0.3, buzz: 0.25 },
  murmur: { styles: ['expr-voice-2-f'], speed: 0.72, pitch: 0.8, wobble: 0.4, buzz: 0.45 },
};
export const ASKERS = [1, 2, 0, 4, 3, 5, 0, 2, 3, 1, 5, 4]; // which villager voice each quest giver has
// Words the pronunciation dictionary doesn't know.
export const SAY = { Arre: 'ɑɹˈeɪ', arre: 'ɑɹˈeɪ', Accha: 'ˈɑtʃɑː', beta: 'bˈeɪtɑː', Bas: 'bˈʌs', bas: 'bˈʌs', chappal: 'tʃˈɑːpəl', roti: 'ɹˈoʊtiː', sahib: 'sˈɑːhɪb', Kindly: 'kˈaɪndli' };
