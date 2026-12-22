import assert from 'node:assert/strict';
import { generateSceneFromPrompt } from '../src/engine/sceneGenerator';
import { understandPrompt } from '../src/engine/aiUnderstanding';
import { validateAndRepairScene } from '../src/engine/sceneValidator';
import type { AnimationScene, SceneLayer } from '../src/types/animation';

const prompts = [
  'एक लड़का पार्क के बड़े पेड़ के पास चलता है और बंदर डरकर भाग जाता है',
  'A boy runs and jumps in a park',
  'एक बच्चा बारिश में छाता लेकर चलता है',
  'मरीज़ चिंतित दिखता है, फिर समय पर रिपोर्ट मिलने से राहत महसूस करता है',
];


const homeSamplePrompt = 'साफ़ यूनिफ़ॉर्म और किट के साथ घर आकर सुरक्षित और आरामदायक तरीके से सैंपल लेते हुए।';
const homeSampleUnderstanding = understandPrompt(homeSamplePrompt);
assert.ok(homeSampleUnderstanding.expandedPrompt.includes('Healthcare worker'),
  'A new Hindi sample-collection prompt should infer a healthcare worker scenario');
const homeSampleScene = generateSceneFromPrompt(
  homeSamplePrompt,
  '16:9',
  8,
  homeSampleUnderstanding.expandedPrompt,
);
assert.ok(homeSampleScene.layers.some((layer) => layer.name === 'Lab Technician' || layer.name === 'Doctor'),
  'Home sample collection should create a medical worker');
assert.ok(homeSampleScene.layers.some((layer) => layer.name === 'Man' || layer.name === 'Patient'),
  'Home sample collection should create a patient');
assert.ok(homeSampleScene.layers.some((layer) => layer.kind === 'chair' || layer.kind === 'sofa'),
  'Home sample collection should include patient seating');
assert.ok(homeSampleScene.layers.some((layer) => layer.kind === 'table'),
  'Home sample collection should include a clean preparation table');
assert.ok(homeSampleScene.layers.some((layer) => layer.props.headAccessory === 'mask'),
  'Medical worker should have a face mask');


for (const prompt of prompts) {
  const scene = generateSceneFromPrompt(prompt, '16:9', 8);
  assert.ok(scene.layers.length > 0, `Scene has no layers for prompt: ${prompt}`);
  assert.ok(scene.layers.some((layer) => layer.visible), `No visible layer for prompt: ${prompt}`);
  for (const layer of scene.layers) {
    assert.ok(layer.id && layer.name, `Layer identity missing for prompt: ${prompt}`);
    assert.ok(Array.isArray(layer.keyframes) && layer.keyframes.length >= 2,
      `Layer needs at least two keyframes: ${layer.name}`);
    for (const frame of layer.keyframes) {
      assert.ok(Number.isFinite(frame.time) && frame.time >= 0 && frame.time <= 1,
        `Invalid keyframe time in ${layer.name}`);
      assert.ok(Number.isFinite(frame.x) && Number.isFinite(frame.y),
        `Invalid keyframe position in ${layer.name}`);
      assert.ok(Number.isFinite(frame.scale) && Number.isFinite(frame.opacity),
        `Invalid keyframe scale/opacity in ${layer.name}`);
    }
  }
}

const hindiMultiActor = generateSceneFromPrompt('एक लड़का पेड़ के पास है, चिड़िया ऊपरी डाली पर बैठी है और खरगोश पास में है', '16:9', 8);
const hindiActors = hindiMultiActor.layers.filter((layer) =>
  ['character_human', 'animal'].includes(layer.kind));
assert.ok(hindiActors.some((layer) => layer.name === 'Boy'), 'Hindi लड़का should create a Boy layer');
assert.ok(hindiActors.some((layer) => layer.props.species === 'bird'), 'Hindi चिड़िया should create a bird layer');
assert.ok(hindiActors.some((layer) => layer.props.species === 'rabbit'), 'Hindi खरगोश should create a rabbit layer');


const patientStory = generateSceneFromPrompt(
  'मरीज़ चिंतित दिखता है, फिर समय पर रिपोर्ट मिलने से राहत महसूस करता है',
  '16:9',
  8,
);
const worriedPatient = patientStory.layers.find((layer) => layer.name === 'Patient - Worried');
const relievedPatient = patientStory.layers.find((layer) => layer.name === 'Patient - Relieved');
assert.ok(worriedPatient, 'Hindi patient prompt should create a worried patient');
assert.ok(relievedPatient, 'Hindi patient prompt should create a relieved patient');
assert.equal(worriedPatient.props.expression, 'sad');
assert.equal(relievedPatient.props.expression, 'happy');
assert.ok(worriedPatient.keyframes.some((frame) => frame.time === 0.52 && frame.opacity === 1));
assert.ok(worriedPatient.keyframes.some((frame) => frame.time === 0.62 && frame.opacity === 0));
assert.ok(relievedPatient.keyframes.some((frame) => frame.time === 0.64 && frame.opacity === 1));
assert.ok(patientStory.layers.some((layer) => layer.name === 'Medical Report'),
  'Patient story should show the report arriving');

const pathologyLab = generateSceneFromPrompt(
  'एक व्यक्ति स्वास्थ्य को लेकर थोड़ा चिंतित दिखता है। बैकग्राउंड में पैथोलॉजी लैब का साफ़ आइकन और माइक्रोस्कोप दिखता है।',
  '16:9',
  8,
);
assert.equal(pathologyLab.environment.groundStyle, 'floor',
  'Pathology lab prompt should switch the scene to an indoor laboratory background');
assert.ok(pathologyLab.layers.some((layer) => layer.kind === 'character_human'),
  'Pathology lab scene should preserve the person actor');

const base = generateSceneFromPrompt('A boy walks in a park', '16:9', 8);
const actorIndex = base.layers.findIndex((layer) =>
  ['character_human', 'animal', 'robot'].includes(layer.kind));
assert.ok(actorIndex >= 0, 'Actor prompt should produce a character layer');

const damaged = structuredClone(base) as AnimationScene;
const damagedActor = damaged.layers[actorIndex] as SceneLayer;
damagedActor.keyframes = [
  { time: Number.NaN, x: Number.NaN, y: 140, scale: Number.NaN, rotation: 0, opacity: 2, easing: 'invalid' as never },
];
const repaired = validateAndRepairScene(damaged);
const repairedActor = repaired.layers[actorIndex];
assert.ok(repairedActor.keyframes.length >= 2, 'Validator should repair a one-frame timeline');
for (const frame of repairedActor.keyframes) {
  assert.ok(Number.isFinite(frame.time) && frame.time >= 0 && frame.time <= 1);
  assert.ok(Number.isFinite(frame.x) && Number.isFinite(frame.y));
  assert.ok(Number.isFinite(frame.scale) && frame.scale >= 0.05 && frame.scale <= 8);
  assert.ok(frame.opacity >= 0 && frame.opacity <= 1);
  assert.ok(['linear', 'easeInOut', 'easeOut', 'easeIn', 'spring'].includes(frame.easing));
}

// Off-canvas positions are intentional for entrances/exits and must not be clamped.
const exitScene = structuredClone(base) as AnimationScene;
const exitActor = exitScene.layers[actorIndex];
exitActor.keyframes[0].x = -12;
const exitRepaired = validateAndRepairScene(exitScene);
assert.equal(exitRepaired.layers[actorIndex].keyframes[0].x, -12);

const resultDelivery = generateSceneFromPrompt(
  'जल्द ही व्यक्ति को मोबाइल/रिपोर्ट मिलती है और चेहरे पर सुकून की मुस्कान दिखती है। स्क्रीन पर *"Home Sample Collection • Fast & Accurate Reports"* का संदेश आता है।',
  '16:9',
  8,
);
assert.ok(resultDelivery.layers.some((layer) =>
  layer.name === 'Person - Happy with Result' && layer.props.expression === 'happy' && layer.props.heldItem === 'phone'),
  'Result-delivery prompt should show the person smiling with a phone');
assert.ok(resultDelivery.layers.some((layer) =>
  layer.name === 'Delivered Medical Report' && layer.props.text === 'REPORT READY'),
  'Result-delivery prompt should show the delivered report');
assert.ok(resultDelivery.layers.some((layer) =>
  layer.kind === 'title_text' && layer.props.text === 'Home Sample Collection •'),
  'Result-delivery prompt should show the first exact slogan line');
assert.ok(resultDelivery.layers.some((layer) =>
  layer.kind === 'title_text' && layer.props.text === 'Fast & Accurate Reports'),
  'Result-delivery prompt should show the second exact slogan line');


const farmerScene = generateSceneFromPrompt('एक किसान ट्रैक्टर से खेत जोत रहा है', '16:9', 8);
assert.ok(farmerScene.layers.some((layer) => layer.name === 'Farmer'), 'Farmer prompt must create a farmer, not only a tractor');
assert.ok(farmerScene.layers.some((layer) => layer.name === 'Tractor'), 'Farmer prompt must create the tractor');
assert.equal(farmerScene.environment.groundStyle, 'grass', 'Farmer prompt must use a green farm/field background');
assert.ok(farmerScene.layers.some((layer) => layer.name === 'Fresh Ploughed Field Furrows'),
  'Ploughing scene must show visible field furrows');
assert.ok(farmerScene.layers.find((layer) => layer.name === 'Farmer')!.keyframes[0].x > 50,
  'Farmer should be composed beside/on the tractor, not far away from it');
assert.equal(farmerScene.layers.find((layer) => layer.name === 'Farmer')!.props.pose, 'sitting',
  'Farmer should be seated as the tractor driver');

const astronautScene = generateSceneFromPrompt('एक अंतरिक्ष यात्री चाँद पर उतरकर झंडा लगा रहा है', '16:9', 8);
assert.ok(astronautScene.layers.some((layer) => layer.name === 'Astronaut'), 'Hindi astronaut prompt must create an astronaut');
assert.equal(astronautScene.environment.groundStyle, 'space', 'Astronaut prompt must create a space environment');
assert.ok(astronautScene.layers.some((layer) => layer.name === 'Planted Mission Flag'),
  'Moon-landing scene must show a planted flag');

const labProcessingScene = generateSceneFromPrompt(
  'लैब में सैंपल प्रोसेस करते हुए और रिपोर्ट तैयार करते हुए।',
  '16:9',
  8,
);
assert.equal(labProcessingScene.environment.groundStyle, 'floor',
  'Sample-processing prompt must create an indoor laboratory');
for (const required of ['Sample Analyzer', 'Blood Sample Tube Rack', 'Microscope', 'Computer and Digital Report']) {
  assert.ok(labProcessingScene.layers.some((layer) => layer.name === required),
    `Sample-processing scene must visibly include ${required}`);
}

const salaryGuardScene = generateSceneFromPrompt('रोहित 9,000 रुपये की सैलरी पर सिक्योरिटी गार्ड है।', '16:9', 8);
assert.ok(salaryGuardScene.layers.some((layer) => layer.name === 'Security Guard'),
  'Salary prompt must visibly create the security guard character');
assert.ok(salaryGuardScene.layers.some((layer) =>
  layer.kind === 'prop_badge' &&
  (layer.name.includes('₹9,000') || layer.props.text?.includes('₹9,000'))),
  'Salary prompt must display the exact monthly salary amount');

const scientistScene = generateSceneFromPrompt('एक वैज्ञानिक प्रयोगशाला में नया रोबोट बना रहा है', '16:9', 8);
assert.ok(scientistScene.layers.some((layer) => layer.name === 'Scientist'), 'Scientist prompt must create a scientist');
assert.equal(scientistScene.environment.groundStyle, 'floor', 'Laboratory prompt must create an indoor lab background');
assert.ok(scientistScene.layers.some((layer) => layer.name === 'Robot'),
  'Scientist building a robot must show the robot');
assert.ok(scientistScene.layers.some((layer) => layer.name === 'Robot Assembly Workbench'),
  'Robot-building scene must include a workbench');
assert.ok(scientistScene.layers.some((layer) => layer.name === 'Robot Assembly Tool Arm'),
  'Robot-building scene must include assembly equipment');

const chaseScene = generateSceneFromPrompt('A dog chases a boy across the park', '16:9', 8);
const chasingDog = chaseScene.layers.find((layer) => layer.kind === 'animal');
const fleeingBoy = chaseScene.layers.find((layer) => layer.kind === 'character_human');
assert.ok(chasingDog && fleeingBoy, 'Chase prompt should preserve both actors');
assert.equal(chasingDog.motionBehavior.idleAction, 'run', 'The first-mentioned chase actor should run');
assert.equal(fleeingBoy.motionBehavior.idleAction, 'run', 'The chased actor should also run');
assert.ok(chasingDog.keyframes.length >= 3 && fleeingBoy.keyframes.length >= 3,
  'Chase actors should receive coordinated multi-stage movement');

const greetingScene = generateSceneFromPrompt('A boy approaches a girl and greets her', '16:9', 8);
const greetingActors = greetingScene.layers.filter((layer) => layer.kind === 'character_human');
assert.ok(greetingActors.length >= 2, 'Greeting prompt should create both people');
assert.ok(greetingActors.slice(0, 2).every((layer) => layer.motionBehavior.idleAction === 'wave'),
  'Both people should visibly greet each other');
assert.ok(greetingActors.slice(0, 2).every((layer) => layer.keyframes.length >= 3),
  'Greeting should include approach and greeting phases');

const approachScene = generateSceneFromPrompt('A boy approaches a girl', '16:9', 8);
const approachActors = approachScene.layers.filter((layer) => layer.kind === 'character_human');
assert.ok(approachActors.length >= 2, 'Approach prompt should create both people');
assert.ok(approachActors.slice(0, 2).every((layer) => layer.keyframes.at(-1)!.x >= 40 && layer.keyframes.at(-1)!.x <= 60),
  'Approaching actors should finish near each other');


const passingScene = generateSceneFromPrompt('A boy gives a phone to a girl', '16:9', 8);
const passingObject = passingScene.layers.find((layer) => layer.id === 'interaction_object_phone');
assert.ok(passingObject, 'Giving prompt should create a visible phone object');
assert.equal(passingObject.keyframes.length, 3, 'Passed object should travel through three handoff stages');
assert.ok(passingObject.keyframes[0].x < passingObject.keyframes[2].x,
  'Passed object should travel from the first actor toward the receiver');
assert.equal(passingObject.keyframes.at(-1)!.opacity, 0,
  'Handed-off object should disappear from the travel layer after reaching the receiver');
assert.ok(passingScene.layers.some((layer) =>
  layer.kind === 'character_human' && layer.props.heldItem === 'phone'),
  'The receiving girl should visibly hold the passed phone');

const pickupScene = generateSceneFromPrompt('एक लड़का जमीन से गेंद उठाता है', '16:9', 8);
const pickedUpBall = pickupScene.layers.find((layer) => layer.id === 'interaction_object_ball');
assert.ok(pickedUpBall, 'Hindi pickup prompt should create the named ball');
assert.ok(pickedUpBall.keyframes[0].y > pickedUpBall.keyframes[2].y,
  'Picked-up object should move from the ground to the actor hand');
assert.equal(pickedUpBall.keyframes.at(-1)!.opacity, 0,
  'Picked-up object should attach to the actor rather than remain duplicated on the ground');
assert.ok(pickupScene.layers.some((layer) =>
  layer.kind === 'character_human' && layer.props.heldItem === 'ball'),
  'The picking actor should visibly hold the picked-up ball');

const usingScene = generateSceneFromPrompt('A boy uses a phone', '16:9', 8);
const phoneUser = usingScene.layers.find((layer) => layer.kind === 'character_human');
assert.equal(phoneUser?.props.heldItem, 'phone',
  'Use prompt should render the explicitly mentioned phone in the actor hand');



const throwScene = generateSceneFromPrompt('A boy throws a ball to a girl', '16:9', 8);
const thrownBall = throwScene.layers.find((layer) => layer.id === 'interaction_object_ball');
assert.ok(thrownBall, 'Throw prompt should create a ball object');
assert.equal(thrownBall.keyframes.length, 4, 'Thrown ball should have a multi-stage arc');
assert.ok(thrownBall.keyframes[1].y < thrownBall.keyframes[0].y,
  'Thrown ball should rise during its flight');
assert.ok(thrownBall.keyframes[3].x > thrownBall.keyframes[0].x,
  'Thrown ball should travel toward the receiver');

const kickScene = generateSceneFromPrompt('A boy kicks a football across the field', '16:9', 8);
const kickedBall = kickScene.layers.find((layer) => layer.id === 'interaction_object_ball');
assert.ok(kickedBall, 'Kick prompt should create the football');
assert.ok(kickedBall.keyframes[3].x > kickedBall.keyframes[0].x,
  'Kicked ball should move away from the actor');

const catchScene = generateSceneFromPrompt('A girl catches a ball', '16:9', 8);
const caughtBall = catchScene.layers.find((layer) => layer.id === 'interaction_object_ball');
const ballCatcher = catchScene.layers.find((layer) => layer.kind === 'character_human');
assert.ok(caughtBall, 'Standalone catch prompt should create the named ball');
assert.equal(caughtBall.keyframes.length, 3, 'Caught ball should have an incoming flight and catch phase');
assert.ok(caughtBall.keyframes[0].x < caughtBall.keyframes[2].x,
  'Incoming ball should travel toward the catcher');
assert.equal(caughtBall.keyframes.at(-1)!.opacity, 0,
  'Incoming ball should disappear from its travel layer after the catch');
assert.equal(ballCatcher?.props.heldItem, 'ball',
  'The catching actor should visibly hold the caught ball');

const pickupThrowScene = generateSceneFromPrompt(
  'A boy picks up a ball and throws it to a girl',
  '16:9',
  8,
);
const sequentialBall = pickupThrowScene.layers.find((layer) => layer.id === 'interaction_object_ball');
const catchingGirl = pickupThrowScene.layers.find((layer) => layer.kind === 'character_human' && layer.props.heldItem === 'ball');
assert.ok(sequentialBall, 'Pick-up then throw prompt should keep one continuous ball object');
assert.equal(sequentialBall.keyframes.length, 6,
  'Sequential pick-up and throw should animate ground, hand, and flight phases');
assert.ok(sequentialBall.keyframes[0].y > sequentialBall.keyframes[1].y,
  'Sequential object should first rise from the ground into the actor hand');
assert.ok(catchingGirl, 'The receiving girl should catch and hold the thrown ball');
assert.equal(sequentialBall.keyframes.at(-1)!.opacity, 0,
  'Flying ball should disappear at the catch to avoid duplicate rendering');


console.log(`Passed scene-generation and repair tests for ${prompts.length} Hindi/English prompts.`);

const eiffelFantasy = generateSceneFromPrompt('एफिल टावर के ऊपर सुपरहीरो और ड्रैगन उड़ रहे हैं।', '16:9', 8);
assert.equal(eiffelFantasy.environment.groundStyle, 'city', 'Eiffel Tower fantasy scene should use a city background');
for (const required of ['Eiffel Tower', 'Superhero', 'Dragon']) {
  assert.ok(eiffelFantasy.layers.some((layer) => layer.name === required), 'Eiffel Tower fantasy scene must include ' + required);
}
const eiffel = eiffelFantasy.layers.find((layer) => layer.name === 'Eiffel Tower')!;
const hero = eiffelFantasy.layers.find((layer) => layer.name === 'Superhero')!;
const dragon = eiffelFantasy.layers.find((layer) => layer.name === 'Dragon')!;
assert.ok(hero.keyframes[0].y < eiffel.keyframes[0].y && dragon.keyframes[0].y < eiffel.keyframes[0].y, 'Both flying characters must be above the Eiffel Tower');
assert.equal(hero.motionBehavior.idleAction, 'fly', 'Superhero must fly');
assert.equal(dragon.motionBehavior.idleAction, 'fly', 'Dragon must fly');
