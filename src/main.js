import * as THREE from 'three';
import './signageReplace.js';
import { nudgeOffRoad } from './kit/mapObjectsPlan.js'; import { getRoads } from './layout/layout.js';
import { onNewRoad } from './layout/roadClear.js';
import { registerPilotVehicles } from './pilotVehicles.js';
import { createRoamingTraffic } from './roamingTraffic.js';
import { createWomenBystanders } from './womenBystanders.js';
import * as crowdMod from './crowd.js'; // 3 Dec: crowd registry + avoidance
import * as agents from './agents.js'; // 5 Dec (L5): the player reports to the shared registry so traffic yields to its true size
import { zoneBoxes, riseBlocked, SOFT, HARD, collectObstacles, brakeCap, limitSpeed, hardLimitInfo, keepOut, overlapDepth } from './playerVehicleGuard.js'; // 5 Dec (L5): player vehicles vs raised ground + soft people
import { STEP_LIMIT } from './noVehicle.js';
import { createKidsBystanders } from './kidsBystanders.js';
import { createMenBystanders } from './menBystanders.js'; // 3 Dec: men bystanders walking far from the player // 3 Dec: child bystanders in small groups near the school, pond and houses // 2 Dec: women bystanders roaming far from the player // 26 Nov: autos, bikes, bicycles roam the roads
import { registerVillageVehicles } from './villageVehicles.js';
import { registerFarmProps } from './placedPropsFarm.js';
import { registerShopProps } from './placedPropsShops.js';
import { registerNewProps } from './placedPropsNew.js'; // 26 Nov: props_new (scarecrows, pots, fences, climbers, bananas, mangoes, vegetable beds)
import { registerBullCarts, registerUnwiredProps } from './propModels.js'; // 3 Dec stage 3: bullock carts with yoked bulls (models_props)
import { registerVendorCarts } from './vendorModels.js'; // 3 Dec stage 4: five street-food carts (models_vendors), signs painted in code
import { registerChowkProps } from './placedPropsChowk.js'; // 26 Nov: parked vehicles around the village, colour variants, streamed after Play
import { setPropGateRenderer, startPrefetch, startStreaming, startGate, propGateDone, streamHold } from './propGate.js';
import { registerFreeProps } from './freeProps.js';
import { schedule as scheduleFrameWork, runNow as runFrameWorkNow } from './frameQueue.js'; // first: switches TextureLoader to off-thread ImageBitmaps before any texture loads
import { createRenderer, resizeRendererToDisplaySize } from './renderer.js';
import { setCharLightRenderer } from './characterLight.js';
import { createScene, createGround, createSun, loadEnvironment, applyFog } from './scene.js';
import { createPlayer, ThirdPersonCamera, CAMERA_DISTANCE, CAMERA_HEIGHT, PLAYER_RADIUS, PLAYER_HEIGHT } from './player.js';
import { InputController, isTouchDevice } from './controls.js';
import { createComposer, resizeComposer } from './postfx.js';
import { setupFpsCounter, setupStartOverlay, setupLoadingScreen, setReadyGate, reportStage, downloadsIdle, downloadsIdleNow, isDevMode, setStreamHoldNotice } from './ui.js';
import { createSky, updateSky } from './sky.js';
import { getActiveAtmosphere } from './atmosphere.js';
import { buildHeroZone, schoolXZ, SCHOOL_YAW, houseXZ, houseInverseXZ, HOUSE_YAW, halwaiXZ, HALWAI_YAW, HOUSE_CENTER, SCHOOL_CENTER, HALWAI_CENTER, HOUSE_BLOCK, HOUSE_STAIRS, HOUSE_ROOF_Y, SCHOOL_ROOM, HOUSE_HAND_PUMP_POSITION, PALETTE, darken } from './village.js';
import { BuildingKit } from './buildingKit.js';
import { createWayfinding } from './wayfinding.js';
import { afterReady } from './afterReady.js';
import { createMapGates } from './mapGates.js';
import { milestoneSites, createMilestone } from './milestones.js';
import { roadLegs, spurLegs, roadAt } from './eastRoad.js';
import { propCells, createPropCell, PLANT_MODELS } from './villageProps.js';
import { newHousePlantSites, newHouseFurnitureSites } from './kit/newHouseProps.js';
import { roofCells, createRoofCell } from './rooftops.js';
import { mergeAcrossGroups, mergeGroupByMaterial } from './mergeUtils.js';
import { buildContactShadows } from './contactShadows.js';
import { createAssetSlotRegistry } from './assetSlots.js';
import { updateCharacterAnims } from './characterAnim.js';
import { setupGather } from './gatherScene.js';
// S7 WIRING (characters): distance tiers for the Tripo characters (src/characterLOD.js)
import { initCharacterLOD } from './characterLOD.js';
import { setSwapCamera } from './canSwap.js';
import { holdModelLoads, releaseModelLoads, setLoaderRenderer } from './loaders.js';
import { buildField, FIELD_CENTER, FIELD_SIZE, TRACK_CORNERS } from './field.js';
import { buildCanal, distanceToCanalWater } from './canal.js';
import { buildFieldChannel } from './fieldChannel.js';
import { buildVegetation, lanesideClusters, buildGardenPlants, GARDEN_KIND } from './vegetation.js';
import { buildTrees } from './trees.js';
import { BAAGH_POSITION, MANGO_TREE_PLACEMENTS, MANGO_KNOCK_POSITIONS } from './baagh.js';
import { buildDust } from './dust.js';
import { spawnVehicles, buildBikeGroup, updateWheel, TROLLEY_HALF_WIDTH, TROLLEY_HALF_LENGTH, TRACTOR_HITCH_Z, TROLLEY_HITCH_LOCAL_Z } from './vehicles.js';
import { createGroundFeel } from './groundFeel.js';
import { escapeStuck, trolleyPoseFor } from './vehicleEscape.js'; // 7 Dec: never-stuck assist (tools/bazaar-stuck-sweep.mjs)
import { syncTractorDriver } from './tractorDriver.js'; // 7 Dec: the seated driver on the player's tractor
import { tractorZoneAt, rigLaneHeading } from './travelZone.js'; // 6 Dec order: tractor/bicycle quick switch, zone rules from rigLaneOk
import { createTravelSwitch, findSpot, alignHeading } from './travelSwitch.js';
import { WALKABLE_RECTS } from './walkable.js';
import { pt, localPt, ANCHORS, OLD_SHIFT } from './anchors.js';
import { turnSiteGroup, applyTurn } from './turn.js';
import { MAP_COMPOUND_WALLS, createMapCompoundWall } from './mapCompoundWalls.js';
import { wireSiteSlot, slotInfo, isPlaceSite } from './siteSlots.js';
import { pAdd, perfProbe } from './perfProbe.js';
import { setupDebug, OFF as DBG_OFF } from './debugPanel.js';
import { resolveMove, resolveOrientedMove, resolveTowedMove, positionBlocked } from './movement.js';
import { AudioEngine } from './audio.js';
import { buildBackgroundHouses, abadiGardenPlants, abadiSmokeSources, abadiPropSites, abadiRoofSites } from './scenery.js';
import { createRoofMonkeys } from './roofMonkeys.js'; // monkeys on roof water tanks
import { createVillageHouses } from './villageHouses.js'; // the house kit filling the map's empty house footprints (3 Nov)
import { initNewMapHouses } from './kit/houses.js'; // S7 WIRING (houses): the 21 Nov map's ~490 houses, ?layout=new only
import {
  buildTemple,
  buildTempleProps,
  buildFlowerStall,
  buildTempleLane,
  TEMPLE_POS,
  templeXZ,
  TEMPLE_YAW,
  turnTempleGroup,
  PLINTH as TEMPLE_PLINTH,
  PEEPAL_PLATFORM_POS,
  PEEPAL_PLATFORM_RADIUS,
  FLOWER_STALL_POS,
  TEMPLE_LANE_START,
  TEMPLE_LANE_BEND,
  TEMPLE_LANE_ARRIVE,
  TEMPLE_LANE_WIDTH,
} from './temple.js';
import { vehicleFootprintBox, vehicleSolidBoxes, orientedFootprintBox, orientedBoxClearance, orientedBoxWorstClearance, initStaticColliders, requestColliderRebuild, setStaticColliders, AUTO_BODY_RADIUS, lastCarves, colliderStats, minSignedDistanceToColliders, STATIC_COLLIDERS, orientedBoxOverlapsAnyBox, resolveOrientedCollisions, staticBoxesNear } from './collision.js';
import {
  buildBazaarRow,
  buildBazaarCountersAndShutters,
  buildBazaarSignboards,
  buildBazaarInteriors,
  buildBazaarKiranaGoods,
  buildTeaStallChowk,
  buildChowkPlaza,
  buildBazaarLane,
  BAZAAR_UNITS,
  bazaarUnitCx,
  bazaarXZ,
  BAZAAR_YAW,
  turnBazaarGroup,
  BAZAAR_FRONT_Z,
  BAZAAR_ROW_CZ,
  CHOWK_TEA_POS,
  CHOWK_TEA_ROT,
  CHOWK_CENTER,
  CHOWK_PLAZA,
  CHOWK_TURN_DEG,
  BAZAAR_LANE_START,
  BAZAAR_LANE_BEND,
  BAZAAR_LANE_ARRIVE,
  BAZAAR_LANE_ROW_WIDTH,
  BAZAAR_ROW_FRONTAGE_START,
  BAZAAR_WEST_X,
  BAZAAR_EAST_X,
} from './bazaar.js';
import { createNPC } from './npc.js';
import { createStaticPeople } from './staticPeople.js'; // 3 Dec: shopkeepers, vendors, customers and the old capsule crowds are baked static figures (12-18 draw calls at most, nearest 30 within 60 m)
import { createGaushalaCattle } from './gaushalaCattle.js';
import { createMonkeyNPC, createCattleHerd, createDogPack, ANIMAL_MESHES, DOG_FOOTPRINT_RADIUS } from './animals.js';
import { createZoneManager } from './zoneManager.js';
import { BUILDING_ROUTES } from './doorRouting.js';
import { createWaypointLoop, createStirLoop, createFollowRoutine, createWaypointRun, ROUTES as NPC_ROUTES } from './npcRoutines.js';
import { CHARACTER_BUILDERS, createHumanoidAnimator } from './characters.js';

// Finish-line Step 2 — a code-built stylised character (src/characters.js) in
// place of a flat capsule, for the four named NPCs the art director asked for
// first (Maa, Dada, postman, halwai). Keeps the exact same contract
// createNPC()'s capsule already had — a named Group with `.userData.mesh` set
// to the one real visible mesh (so the existing asset-slot hide-list
// (assetSlots.register below) and src/npcRoutines.js's waypoint/follow
// rotation keep working completely unchanged — those only ever touch
// `npcGroup.position`/`.rotation.y`, never caring what's inside. The returned
// `animate(dt, isMoving)` is new — call it once per frame (main.js's render
// loop below) to drive the character's own idle-breathing/walk-cycle rock.
// Tripo drop-in sizes for the side-job men, aunty and kids (docs/asset-slots.md). Each spawned instance gets its own
// slot (`doodhwala#2`) that loads the shared `doodhwala.glb`; set once assetSlots exists.
const CHARACTER_SLOT_DIMS = {
  doodhwala: { w: 0.66, h: 1.7, d: 0.66 }, kulfiwala: { w: 0.66, h: 1.7, d: 0.66 }, chaatwala: { w: 0.66, h: 1.7, d: 0.66 },
  bantawala: { w: 0.66, h: 1.7, d: 0.66 }, shopkeeper: { w: 0.66, h: 1.7, d: 0.66 },
  villager_aunty: { w: 0.62, h: 1.58, d: 0.62 },
  kid_a: { w: 0.5, h: 1.25, d: 0.5 }, kid_b: { w: 0.5, h: 1.25, d: 0.5 }, kid_c: { w: 0.5, h: 1.25, d: 0.5 }, kid_d: { w: 0.45, h: 1.15, d: 0.45 },
};
let registerCharacterSlot = null;
function buildCharacterNpc(key, position, rotationY, name) {
  const { root, bodyPivot } = CHARACTER_BUILDERS[key]();
  root.name = name;
  root.position.set(position.x, 0, position.z);
  root.rotation.y = rotationY;
  root.userData.mesh = bodyPivot.children[0]; // the one merged draw call
  if (key in CHARACTER_SLOT_DIMS) registerCharacterSlot?.(key, root);
  return { root, animate: createHumanoidAnimator(bodyPivot) };
}
import {
  findNearestInteraction,
  resolveLabel,
  MAA_POSITION,
  HALWAI_NPC_POSITION,
  BELL_POSITION,
  CHARPAI_POSITION,
  TEACHER_POSITION,
  SISTER_SCHOOL_POSITION,
  INTERACTION_POINTS,
  registerShopBuy,
  registerSabziWeighing,
  registerBangleTryOn,
  registerDarziKurta,
  linkPostmanPosition,
  linkMonkeyPosition,
  registerMangoKnock,
  registerRoofEnding,
} from './interactions.js';
import { buildSackPile, createSackCarrier, PITAJI_POSITION, SACK_PILE_POSITION, KIRANA_POSITION } from './wheatErrand.js';
import { surfaceAt } from './surfaces.js';
import { registerStagingYard } from './stagingYard.js';
import { createYardSite } from './yardModels.js';
import { applyDipHoles, dipHeightAt, dipHeightRaw } from './dips.js';
import { surfaceAt as moverSurfaceAt } from './moverGround.js'; // G3: cycle wheels and walkers on the real surface (road lips, kerbs, dug banks)
import { markFigure } from './standOn.js'; // pond, johad, canal dug for real (local dips)
import { createPond, createTubewell, createTeaStallHaystacks, createMapHaystacks, createFieldPropSite, createDungCakeYard, createSugarcaneBelt, createJohad, createKhalihan, createAnganwadi, createDudhDairy, createHealthSubCentre, createChemist, createMasjid, createGurudwara, createTvHouse, createManihari, createSabziRehris, createJainMandir, createHighwayCluster, createJalebiStall, createBantaShop, createChaatThela, createMelaGround, createKhelMaidan, createGurukul, createMandi, createEastRoadLeg, createGaliEdging, createBoundaryWall, createOldHaveli, createGaushala, createCarromScene, createLaneLaundry, createLaneWaterCorner } from './farmSites.js';
import { updateLampPools } from './lampPools.js';
import { registerLongWalks } from './longWalks.js';
import { registerRideNooks } from './rideNooks.js';
import { createBellProp, createFlagpoleProp, createDonationBoard, createStreetLamps, createWaterTankProp, lampNight } from './props.js';
import { createZeroMilestone } from './zeroMilestone.js'; // zero milestone + flag at the village square (docs/PARALLEL.md item 6)
import { createBazaarLife } from './bazaarLife.js';
import { createHeroCast } from './heroCast.js'; // 8 Dec (row 33): the main characters at their story places + the one-time name card
import { createLifeScenes } from './lifeScenes.js';
import { createLifeScenes2 } from './lifeScenes2.js';
import { createChaurahaEdges } from './chaurahaEdges.js'; // houses, open shops and corner groups ringing the chauraha (docs/SPATIAL_SENSE.md section 1)
import { createSmallShops } from './smallShops.js'; // removed 25 Nov: stood on road, her order (flag SMALL_SHOPS_REMOVED_25NOV inside smallShops.js)
import { createMilkCentre } from './milkCentre.js';
import { createRoadEvents, GOAT_FOOTPRINT_RADIUS, HERDER_FOOTPRINT_RADIUS } from './roadEvents.js';
import { createMainRoadFrontage } from './mainRoadFrontage.js'; // second pass: fills the gaps armFrontage left on the main road N + S arms
import { createArmFrontage } from './armFrontage.js'; // kit houses, open shops and doorstep sets along both sides of every arm
import { createGullyLife } from './gullyLife.js'; // open shops, vendors, people in the two gullies off the chauraha
import { createMainRoadLife } from './mainRoadLife.js'; // something to see every ~8 s along the whole main road (src/mainRoadLife.js)
import { createCyclistEvents } from './cyclistEvents.js';
import { createCyclistEvents2 } from './cyclistEvents2.js';
import { createAnimalsExtra } from './animalsExtra.js';
import { createInteractionsExtra } from './interactionsExtra.js';
import { createInteractionsVillage } from './interactionsVillage.js';
import { createNostalgiaDiscoveries } from './nostalgiaDiscoveries.js';
import { createWallStories } from './wallStories.js';
import { createOddityDiscoveries } from './oddityDiscoveries.js';
import { createVendors } from './vendors.js';
import { createVendors2 } from './vendors2.js';
import { createNostalgia } from './nostalgia.js';
import { createScooters } from './scooters.js';
import { createIceCreamCarts } from './iceCreamCarts.js';
import { createVillageOddities } from './villageOddities.js';
import { createVillageFixtures } from "./villageFixtures.js";
import { createVillageFurniture } from './villageFurniture.js';
import { createVillageFurniture2 } from './villageFurniture2.js';
import { createVillageFurniture3 } from './villageFurniture3.js';
import { createVillageFurniture4 } from './villageFurniture4.js';
import { createWallWriting } from './wallWriting.js';
import { createNightController } from './night.js';
import { createDaylineController, dayProgressForQuestStep } from './dayline.js';
import { buildTeaStall, buildGeneralStore, buildGeneralStoreGoods, buildShopRoofs, buildShopWalls, buildShopCounters, TEA as TEA_DIMS, STORE as STORE_DIMS } from './shops.js';
import { placeBoardsMesh, placeBoardsBatch, syncPlaceBoards } from './placeBoards.js';
import { placeBatchRoot, syncPlaceBatches } from './placeBatch.js';
import { setPlantFocus, setPlantGate } from './realPlants.js';
import { generalStoreGoods, halwaiGoods, teaStallGoods, mergeGoodsMeshes, loadSodaCrate } from './shopGoods.js';
import { buildSignboards } from './signboards.js';
import { createSteam } from './steam.js';
import { createHalwaiFire } from './halwaiFire.js';
import { updateWater } from './water.js';
import { Dialogue } from './dialogue.js';
import { createQuestState, QUEST_STEPS, OBJECTIVE_TEXT, ERRANDS_ON } from './quest.js';
import { createPaperRound } from './paperRound.js'; // 14 Dec: the release story
import { chowkidarSpot as paperChowkidarSpot } from './chowkidarSpot.js';
import { createWaypointGlow, updateWaypoint } from './waypoint.js';
import { applyQuality, loadSavedQuality, saveQuality, loadSavedVolume, saveVolume } from './quality.js';
import { inBuilding as paperInBuilding, loadSavedGame, saveGame, getCharacter, setCharacter, getTravel, setTravel, setPositionProvider, savedSpawn, setVehicleProvider, savedVehicle } from './save.js';
import { startPlayerPet } from './playerPet.js'; // 5 Dec: the family dog follows the player (lazy, after Play)
import { initLayoutWiring } from './layout/layout-wiring-entry.js'; import { isNewLayout } from './layout/layout.js'; // S7 WIRING (layout): the approved map behind ?layout=new, docs/s7/layout.md
import { setupPauseMenu } from './pause.js';
import { setupCredits } from './credits.js';
import { setupControlsHelp } from './controlsHelp.js';
import { createFreeRoam, LANES as MAP_LANES, PLACES } from './freeRoam.js';
import { createMinimap } from './minimap.js';
// storyBeats.js and sideJobs.js are dynamic imports (modLate below): first needed after Play, so they stay out of the pre-Play download
import { spot } from './missionsLayout.js'; // S7 WIRING (missions): approved-map spots for missions, jobs and NPCs (identity under ?layout=old)
import { ROAD_CHUNKS, createMapRoads, mapLampLegs, mapBandClearance, allRoadLines } from './mapRoads.js';
import { createDirtTracks, DIRT_TRACKS_ZONE } from './dirtTracks.js';
import { createAmbientLife } from './ambient.js';
import { createVillageSounds } from './villageSounds.js';
import { createAfternoonMood, addHeatShimmer } from './afternoonMood.js';
import { createAmbientBeds } from './ambientBeds.js';
import { createPlayerCycle } from './playerCycle.js';
import { createRiderLegs } from './riderLegs.js';
import { initPerfS7 } from './renderer.js'; // S7 WIRING (perf)
import { initEdition, getQuality, getEdition } from './edition.js'; // S7 WIRING (desktop)
// S7 WIRING (shops-land)
import { initShopsLand } from './kit/landInit.js';
import { initMapObjects } from './kit/mapObjectsInit.js'; // S7 WIRING (mapobjects)
import { ver } from './assetUrl.js';
import { initServiceWorkerSupport, seedAndPrune } from './swRegister.js';
import { houseShaderWarm, sharedMaterialWarm, postPassWarm } from './shaderWarm.js';
import { releaseDeferredMaps, deferredMapsDone, deferredMapsReady, priorityMapsReady } from './deferredMaps.js'; // normal/roughness/ao maps after the Play unlock
import { lateDone, isLateDone, yieldToMain, track, sliceGen, markPlaying } from './kit/lateBuild.js'; // boot-CPU pass: shops/land/map objects build after the Play gate
import { startWallPosters } from './kit/wallMurals.js'; // 26 Nov: new wall poster atlas, laid out after Play
import { worldBounds } from './zoneManager.js'; // S7 WIRING (perf): player travel limits follow the active layout

// S7 WIRING (perf): old = x -238..880, z +-280 (byte-for-byte the previous hardcoded limits); new = the approved map's
// canal (x 824) and fields (to x 1090) and the wider field band (z +-380) are reachable, which the old hardcoded
// GROUND_HALF_X=880 / GROUND_HALF_Z=280 cut off.
const WORLD = worldBounds();
const GROUND_HALF_EXTENT = -WORLD.minX; // keep the player a couple metres inside the ground
const GROUND_HALF_Z = WORLD.maxZ;
const GROUND_HALF_X = WORLD.maxX; // the staging yard (src/stagingYard.js) lies east of the village; the drawn ground reaches further still
const MOVE_SPEED = 4.2; // m/s, walking pace
// 25 Nov playtest: the 24 Nov split (20 / 27 km/h, 3 s pickup) felt far too slow, a real cycle moves faster. Now 25 cruise, 32 sprint,
// about 2 s pickup with a firm push-off (not instant, not a motorbike). Fixed cycle speeds, not a walking multiple (7 Nov).
const CYCLE_TOP_SPEED = 25 / 3.6; // m/s, 25 km/h cruise (pedal, no Shift)
const CYCLE_SPRINT_SPEED = 32 / 3.6; // m/s, 32 km/h, Shift held
const CYCLE_PUSH_ACCEL = 6.0, CYCLE_ROLL_ACCEL = 2.0; // m/s2: firm push-off from rest, easing to a steady pedal at cruise; ~1.9 s from rest to cruise, ~3 s to sprint
const cycleAccelAt = (v) => Math.max(CYCLE_ROLL_ACCEL, CYCLE_PUSH_ACCEL - (CYCLE_PUSH_ACCEL - CYCLE_ROLL_ACCEL) * Math.max(0, v) / CYCLE_TOP_SPEED);
const CYCLE_COAST = CYCLE_TOP_SPEED / 5; // no input: coast to a stop in about 5 s
const CYCLE_BRAKE = CYCLE_TOP_SPEED / 0.8;
const CYCLE_HALF_W = 0.3, CYCLE_HALF_L = 0.9; // 0.6 m wide by 1.8 m long footprint, oriented along the heading
// Cycle handling (docs/PARALLEL.md C, 10 Nov). Kinematic bicycle: yaw rate = speed / wheelbase * tan(handlebar).
const CYCLE_WHEELBASE = 1.1; // m
const CYCLE_PUSH_TURN = 70 * Math.PI / 180; // rad/s: A/D at a standstill turns the cycle on the spot (walked round by hand)
const CYCLE_REVERSE = 1.2; // m/s: S at a standstill walks the cycle backwards
const CYCLE_BAR_IN = 0.12, CYCLE_BAR_OUT = 0.2; // s: handlebar reaches the key's angle / recentres (95 %)
const CYCLE_CAM_LAG = 0.25; // s: camera yaw follows the heading with this time constant
/** Tightest turning radius (m) at a speed: 2.2 m at walking pace (so a U-turn fits a 6 m gali), 3 m at 7.5 m/s (a ~6 m circle across),
 * 4.5 m sprinting (~9 m across). The handlebar limit is atan(wheelbase / radius). */
const cycleTurnRadius = (v) => { v = Math.abs(v); return v <= 1.5 ? 2.2 : v <= 7.5 ? 2.2 + (v - 1.5) * (0.8 / 6) : 3 + (v - 7.5) * 0.75; };
let onCycle = !new URLSearchParams(window.location.search).get('play') && new URLSearchParams(window.location.search).get('compare') !== 'tvuncle'; // the player starts on a cycle (3 Nov): C gets off / on. ?play=<character> reviews start on foot (18 Nov: the cycle's placeholder rider arms showed on the real models)
let cycleSpeed = 0, cycleHeading = 0, cyclePedalling = false, bellHintShown = false, cycleSoftBellAt = 0; // C4 riding feel: pedalling drives the cranks/bob, B rings the bell
let cycleBar = 0, cycleYawRate = 0, cycleLookAt = -1e9, cycleLookedAtRest = true, cycleThudAt = -1e9, cycleWallHits = 0; // handlebar (rad, + = right), last yaw rate, last mouse/drag look (ms)
const PLAYER_COLLISION_RADIUS = PLAYER_RADIUS + 0.1;
const SIT_CAMERA_DISTANCE = 3.2; // "camera settles" (item 5) — tighter than the normal walking distance
const SIT_CAMERA_HEIGHT = 1.3;
const LIE_CAMERA_DISTANCE = 2.6; // lying on the charpai (new-queue item 5) — lower and closer than sitting
const LIE_CAMERA_HEIGHT = 0.55;

// Hindi names for the mount/dismount prompt (item 2) — vehicle presets only carry an
// English label (src/vehicles.js), used for both the UI and internal preset lookups.
const VEHICLE_LABEL_HI = {
  Tractor: 'ट्रैक्टर',
  Bicycle: 'साइकिल',
  'Bullock cart': 'बैलगाड़ी',
};

/** A point of the square-built school layout (offset from its centre) in the turned world (map turn -11.2 deg, src/village.js). */
const schoolPt = (dx, dz) => schoolXZ(SCHOOL_CENTER.x + dx, SCHOOL_CENTER.z + dz);

/** A point of the square-built house layout (offset from HOUSE_CENTER) in the turned world (map turn 5 deg, src/village.js). */
const houseAt = (dx, dz) => houseXZ(HOUSE_CENTER.x + dx, HOUSE_CENTER.z + dz);

async function main() {
  initServiceWorkerSupport(); // web production build only; ?nosw=1 is the kill switch (src/swRegister.js)
  THREE.DefaultLoadingManager.setURLModifier(ver); // content-hash ?v= on every asset url the loaders request (src/assetUrl.js)
  // S7 WIRING (desktop): which edition is running (web 'light' / desktop 'full'), published on window.__dopaharEdition (docs/s7/desktop.md)
  initEdition();
  let renderOK = false; // the opaque title hides the canvas, so no 3D render until the opening view is warmed
  const _lm = (window.__loadMarks = window.__loadMarks || {}); // load-time marks read by tools/load-time-test.mjs
  _lm.mainStart = performance.now();
  THREE.DefaultLoadingManager.itemStart('boot-hold'); // boot-CPU pass: main() now yields to the main thread between builders; keep the loading queue open until its last line so Play cannot unlock mid-boot
  await yieldToMain(); // boot-CPU slice point (25 Nov): hand the thread back so no single task runs long
  let envReady = null; // D1: the HDRI is set BEFORE the warm-up compile; set after it, every material recompiled in a second long freeze
  // D1: shaders compile against the composer's render target (the variants the RenderPass actually draws), early and
  // again at the gate; textures upload a few per frame while the title is up, so the first frame after Play is cheap.
  const preCompile = () => { try { const _rt = renderer.getRenderTarget(); renderer.setRenderTarget(composer.inputBuffer); const p = renderer.compileAsync(scene, camera); renderer.setRenderTarget(_rt); return p; } catch (e) { return Promise.resolve(); } };
  // 9 Dec (load time): compileAsync leaves each program's uniform lookup (WebGLProgram.getUniforms, which makes the browser finish the link) to
  // its first draw, so ~150 of them landed inside ONE warm frame (a ~4.5 s task). Do them here instead, a slice at a time with the thread handed
  // back between slices: same work, no single long task. Programs are cached on the program object, so the warm frame finds them done.
  const touchPrograms = async () => {
    try {
      const t0 = performance.now(); let n = 0, last = performance.now();
      for (const pr of renderer.info.programs.slice()) {
        try { pr.getUniforms(); pr.getAttributes(); n++; } catch (e) { /* skip */ }
        if (performance.now() - last > 40) { await afterMs(0); last = performance.now(); }
      }
      _lm.touchedPrograms = n; _lm.touchMs = Math.round(performance.now() - t0);
    } catch (e) { /* the first draw links them instead */ }
  };
  const warmedTex = new WeakSet(); let warmList = [], warmScanAt = 0;
  let postPressWarmUntil = 0, postPressCompileAt = 0; // set at Play
  const _noWarm = new URLSearchParams(window.location.search).has('nowarm'); // D1 experiment switch: no texture uploads behind the title
  const _noDecode = new URLSearchParams(window.location.search).has('nodecode'); // D1 A/B switch: upload without the off-thread decode
  const decodedImg = new WeakSet(), decodingImg = new WeakSet();
  let _lastTickAt = 0; const _warmBurst = new URLSearchParams(window.location.search).has('warmburst'); // D1 A/B: the old 25 ms burst per frame
  const warmTextures = (now, budgetMs = 25) => {
    if (now >= warmScanAt) {
      warmScanAt = now + 400; warmList = []; const seen = new Set();
      scene.traverse((o) => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : null; if (!ms) return;
        for (const m of ms) { if (!m || seen.has(m)) continue; seen.add(m); for (const k in m) { const t = m[k]; if (t && t.isTexture && !t.isRenderTargetTexture && t.version > 0 && t.image && !warmedTex.has(t)) warmList.push(t); } } });
    }
    const t0 = performance.now();
    // An <img> texture (THREE.TextureLoader) is decoded lazily on the main thread inside texImage2D. img.decode() does
    // that work off the main thread first, so the upload below only copies pixels (D1: ~1 s of the 4x-CPU title time).
    const decoded = (t) => { const im = t.image; if (_noDecode || !(typeof HTMLImageElement !== 'undefined' && im instanceof HTMLImageElement) || decodedImg.has(im)) return true;
      if (!decodingImg.has(im)) { decodingImg.add(im); (im.decode ? im.decode() : Promise.resolve()).catch(() => {}).then(() => { decodedImg.add(im); }); }
      return false; };
    const later = [];
    let up = 0; // always at least one upload per call, then more while inside the budget
    while (warmList.length && (up === 0 || performance.now() - t0 < budgetMs)) { const t = warmList.pop(); if (warmedTex.has(t)) continue; if (!decoded(t)) { later.push(t); continue; } warmedTex.add(t); up++; try { renderer.initTexture(t); } catch (e) { /* first render uploads it instead */ } _lm.texWarmed = (_lm.texWarmed || 0) + 1; }
    if (later.length) warmList.unshift(...later);
    warmState.left = warmList.length; warmState.scanAt = Math.max(warmState.scanAt, warmScanAt - 400 + 1); // gate: a scan that found nothing left
  };
  // 26 Nov, the honest gate. No timer unlocks Play. It opens only when, for the START AREA (GATE_RADIUS m round the spawn):
  // every file is downloaded, the world is built (deferred assembly + shops/land/map objects), every zone in the ring (70 m) is
  // built, textures are uploaded, shaders compiled and the props around the spawn are ready. Farther zones keep streaming
  // ahead of the player after Play (src/zoneManager.js). A failed file is counted as done by the loaders, so it cannot hang.
  let createSideJobs = null, createStoryBeats = null; // set when the two late chunks have arrived (loaded as soon as the Play gate opens)
  const lateMods = () => Promise.all([import('./sideJobs.js'), import('./storyBeats.js')]).then(([a, b]) => { createSideJobs = a.createSideJobs; createStoryBeats = b.createStoryBeats; });
  const GATE_RADIUS = 40;
  const warmCtx = { get renderer() { return renderer; }, get composer() { return composer; }, get camera() { return camera; }, get scene() { return scene; } }; // getters: composer is created later in main()
  let farRelease; const farGo = new Promise((r) => { farRelease = r; }); // what the opening view shows (chowkidar, map signs, road signs, poles) starts once the gate has opened
  let farSlotsRelease; const farSlotsGo = new Promise((r) => { farSlotsRelease = r; }); // 16 Dec (load time): far slot models and the late builds (nature, slim props, birds, carts, parked owners) wait for the title to finish: about 10 MB and 8-10 s off a first 4G visit
  let slotNear = Promise.resolve(); // set where the slots are resolved below
  const warmState = { left: Infinity, scanAt: 0 }; if (new URLSearchParams(window.location.search).has('nowarm')) { warmState.left = 0; warmState.scanAt = Infinity; }
  const afterMs = (ms) => new Promise((r) => setTimeout(r, ms));
  let _postPlayMade = false;
  function makePostPlaySystems() { // 6 Dec (the second loading wait): everything onStart used to create is built behind the title, so its shaders compile and its textures upload before Play is offered
    if (_postPlayMade) return; _postPlayMade = true;
    try { startWallPosters(scene).catch((e) => console.warn('[wall_posters]', e)); } catch (e) { console.warn('[wall_posters]', e); }
    try { roaming = createRoamingTraffic(scene, { getPlayer: () => player.position, groundAt: (x, z) => groundHeightAt(x, z, 0), getPeople: () => crowdMod.obstacles(), assetSlots, open: farSlotsGo }); } catch (e) { console.warn('[roaming_traffic]', e); }
  }
  // 9 Dec (load time): the six walker models (6.2 MB with their low-detail twins, 60 % of the pre-Play download) are fetched only once Play is pressed.
  // Walkers always spawn 46+ m from the player and are shown at low detail beyond 22 m (src/crowd.js WALK / LOD), and a group appears only after its model
  // has loaded anyway, so the first frame shows none either way; they join a few seconds later, unseen or fading in beyond 70 m (the same spawn rules).
  let _bystandersMade = false;
  function makeBystanders() {
    if (_bystandersMade) return; _bystandersMade = true;
    try { women = createWomenBystanders(scene, { getPlayer: () => player.position, getCamera: () => camera, groundAt: (x, z) => groundHeightAt(x, z, 0) }); } catch (e) { console.warn('[women]', e); }
    try { men = createMenBystanders(scene, { getPlayer: () => player.position, getCamera: () => camera, groundAt: (x, z) => groundHeightAt(x, z, 0) }); } catch (e) { console.warn('[men]', e); }
    try { kids = createKidsBystanders(scene, { getPlayer: () => player.position, getCamera: () => camera, groundAt: (x, z) => groundHeightAt(x, z, 0) }); } catch (e) { console.warn('[kids]', e); }
  }
  // 7 Dec (the second loading screen, her second report): compileAsync only covers scene materials. The first REAL frame
  // also compiled the post-processing passes and the shadow-depth programs and uploaded whatever had not been, all inside
  // the first composer.render() after the press (~6.3 s compile + 1.8 s upload in SwiftShader). One real frame drawn under
  // the opaque title does all of it before the press: at the gate end (programs) and again when the deferred maps land (their uploads).
  const warmRender = (why) => {
    if (renderOK || DBG_OFF.has('post')) return;
    try { const t = performance.now(); camRig.update(); composer.render(); renderer.info.reset(); _lm['warmRender_' + why] = Math.round(performance.now() - t); _lm['warmPrograms_' + why] = renderer.info.programs.length; } catch (e) { console.warn('[warm_render]', e); }
  };
  let gateFinished = false; // 7 Dec: true once the whole loader is done; the Play press then draws the village at once
  const warmAt = (p, why) => { // one real composer frame with the player and camera at p (restored after), so its shaders, shadows and uploads are done
    const ox = player.position.x, oz = player.position.z;
    try { player.position.set(p.x, player.position.y, p.z); if (zoneManager) { zoneManager.update(p.x, p.z, 0, null); syncPlaceBatches(); } warmRender(why); _lm['warmAt_' + why] = performance.now(); } catch (e) { console.warn('[warm_at]', e); }
    player.position.set(ox, player.position.y, oz); try { camRig.update(); } catch (e) { /* ignore */ }
  };
  setReadyGate(async () => {
    _lm.gateStart = performance.now();
    try {
      await slotNear; reportStage('slots');
      await lateDone(); reportStage('world'); _lm.worldBuilt = performance.now();
      if (envReady) await envReady.catch(() => {}); _lm.envAwaited = performance.now();
      for (let pass = 0; pass < 40; pass++) {
        if (zoneManager) zoneManager.setGate(gateSpawns, GATE_RADIUS);
        await lateDone();
        if (pass === 0) { try { makePostPlaySystems(); } catch (e) { console.warn('[post_play_early]', e); } }
        for (;;) { if (!zoneManager || zoneManager.gateDone()) break; await afterMs(40); }
        await downloadsIdle();
        _lm.ringBuilt = performance.now(); reportStage('ring');
        const t0 = performance.now(); warmState.left = Infinity;
        for (;;) { if (warmState.left === 0 && warmState.scanAt > t0) break; await afterMs(40); }
        reportStage('textures');
        await Promise.all([houseShaderWarm(warmCtx), sharedMaterialWarm(warmCtx), postPassWarm(warmCtx)]); // src/shaderWarm.js: programs no visible mesh needs yet (hidden atlas houses, shared library kinds)
        await preCompile(); _lm.programsWarm = renderer.info.programs.length; _lm.compileSync = performance.now(); reportStage('shaders');
        // anything the compile or the builds started meanwhile must also finish: loop until a pass changes nothing
        if (isLateDone() && (!zoneManager || zoneManager.gateDone()) && downloadsIdleNow() && warmState.left === 0) break;
      }
    } catch (e) { console.error('gate', e); /* first render compiles instead */ }
    _lm.worldShellReady = performance.now(); await propGateDone(); reportStage('props'); /* props and vehicles around the spawn: downloaded, unpacked, uploaded, compiled (src/propGate.js) */
    if (zoneManager) zoneManager.clearGate();
    // 9 Dec (load time): the gate used to wait for ALL ~129 normal/roughness/ao maps (6.6 s of a 25 s load). Now it waits only for the maps
    // of materials on visible meshes within 120 m of a spawn (what the opening frames draw); the rest still download, just unawaited.
    const prio = new Set();
    try {
      const sph = new THREE.Sphere(), R = 120;
      const near = (o) => { const bs = o.boundingSphere || (o.geometry && (o.geometry.boundingSphere || (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere))); if (!bs) return true; sph.copy(bs).applyMatrix4(o.matrixWorld); return gateSpawns.some((g) => Math.hypot(sph.center.x - g.x, sph.center.z - g.z) < R + sph.radius); };
      scene.updateMatrixWorld(true);
      scene.traverseVisible((o) => {
        if (!o.isMesh || !o.material) return;
        if (o.isInstancedMesh && !o.boundingSphere) o.computeBoundingSphere();
        if (!near(o)) return;
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) for (const k of ['normalMap', 'roughnessMap', 'aoMap']) { const t = m[k]; if (t) { prio.add(t); if (t.source) prio.add(t.source); } }
      });
    } catch (e) { console.warn('[prio_maps]', e); }
    farRelease(); releaseDeferredMaps(prio); // normal/roughness/ao maps download from here, still inside the ONE loading screen (src/deferredMaps.js)
    // 7 Dec (her THIRD "more than one loading screen"): the loader now waits for EVERYTHING the first frames need, so the press has
    // nothing left to do: late chunks, the deferred maps, the rider bake, and a real warm frame at the opening spawn AND the saved spot.
    await Promise.all([lateMods().catch(() => {}).then(() => { _lm.lateModsReady = performance.now(); }), Promise.race([priorityMapsReady(), afterMs(120000)]).then(() => { _lm.prioReady = performance.now(); })]); _lm.mapsReady = performance.now(); reportStage('maps');
    try { if (zoneManager) for (const g of gateSpawns) { zoneManager.update(g.x, g.z, 0, null); syncPlaceBatches(); } } catch (e) { /* warmAt does it again */ } // 9 Dec: show what the warm frames will draw BEFORE the compile, so its programs link in parallel, not inside warmRender
    await preCompile().catch(() => {}); _lm.preCompile2 = Math.round(performance.now()); // maps change material defines (normalMap etc.): compile those programs now, not on the first frame
    { const t0 = performance.now(); warmState.left = Infinity; for (let i = 0; i < 4000; i++) { warmScanAt = 0; warmTextures(performance.now(), 20); if (warmState.left === 0 && warmState.scanAt > t0) break; await afterMs(warmState.left ? 0 : 4); } _lm.lateTexWarmMs = Math.round(performance.now() - t0); } // the maps that just landed upload a few per frame here, not inside the warm frame
    _lm.lateTexDone = Math.round(performance.now()); await touchPrograms(); _lm.touchDone = Math.round(performance.now());
    await downloadsIdle(); _lm.dlIdle2 = Math.round(performance.now()); // the rider bake and anything the maps/compile pulled in
    warmAt(gateSpawns[0], 'spawn'); if (gateSpawns[1]) warmAt(gateSpawns[1], 'saved');
    gateFinished = true; _lm.gateEnd = performance.now();
    farSlotsRelease(); // 16 Dec (load time): far slot models (beyond GATE_RADIUS, unseen at the start) download after the title, not inside it
  });
  setupLoadingScreen(); // before any texture/model/HDRI load below — see ui.js
  // D1: every model except the asset-slot buildings waits until the opening-view slots are in (released below at
  // slotLoads.near), so the near buildings are not queued behind ~2 MB of far props on 4G. `?nohold` to compare.
  let slotFiles = null;
  if (!new URLSearchParams(window.location.search).has('nohold')) {
    holdModelLoads((url) => { if (!slotFiles) return false; const f = url.split('/').pop().replace(/\.glb$/, ''); return slotFiles.has(f); });
  }

  // Phone perf pass (queue item 5) — needed up front since it gates renderer pixel
  // ratio and shadow map settings at creation time, not just post-processing later.
  const touch = isTouchDevice();
  // Mobile pass (task 3) — a couple of CSS rules (dialogue panel position, see
  // index.html) need to know this too, and CSS can't read isTouchDevice() itself.
  document.body.classList.toggle('touch-device', touch);

  const canvas = document.getElementById('scene');
  const renderer = createRenderer(canvas, touch);
  setCharLightRenderer(renderer); // characters' own studio environment (src/characterLight.js)
  setLoaderRenderer(renderer); // KTX2 texture support, the transcoder itself loads lazily after Play

  const scene = createScene();
  const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 500);
  envReady = loadEnvironment(renderer, scene, 'assets/hdri/camdeboo_road_512.hdr').then(() => { _lm.envSet = performance.now(); preCompile(); }).catch((err) =>
    console.error('Failed to load environment HDRI', err)); // D1: started at boot, in parallel with the models (was after the near models)

  // Item 3a (real playtest report — "the village reads as desert", flat grey
  // gravel in every direction) — patchy dry-grass tint across the open ground
  // plus a darker damp patch around the hand pump (src/village.js's
  // HOUSE_HAND_PUMP_POSITION), both shader-only (no new geometry/texture asset,
  // no new draw call — see applyGroundNoiseDetail in src/materials.js).
  // Step E (2026-10-20, art director: "the village still reads as a desert...
  // ground tone warmer and less grey") — a real green patch tint (PALETTE.
  // grassGreen) instead of the deliberately-dry greyGreen this started with, at
  // higher coverage so it actually reads from a normal play distance.
  const ground = createGround({
    grassTint: 0x7b8a4a,
    grassCoverage: 0.7,
    dampSpots: [{ ...houseXZ(HOUSE_HAND_PUMP_POSITION.x, HOUSE_HAND_PUMP_POSITION.z), radius: 2.2, tint: darken(0xffffff, 0.75) }],
  });
  applyDipHoles(ground);
  scene.add(ground);
  scene.add(placeBatchRoot()); // per-material batches of the staged place models (src/placeBatch.js)
  scene.add(placeBoardsBatch()); // every place board, one draw call (src/placeBoards.js)

  const atmosphere = getActiveAtmosphere();
  const sun = createSun(touch, atmosphere);
  // The village stands 600 m east of the origin, so a sun at the origin shadowed nothing there. The light and its target
  // ride a rig that follows the player (snapped to 1 m so shadow edges do not shimmer); sun.position stays the local
  // sun direction that dayline, night and the sky dome read.
  // OFF by default: real shadows at the village add 20 to 85 draw calls per view (measured 3 Nov), and the ceiling is already
  // breached. Try it with ?shadows=follow; turning it on for everyone is the art director's trade-off.
  // S7 WIRING (desktop): the quality preset can switch them on for everyone (getQuality().sunShadows: ON in the full preset since 22 Nov)
  const FOLLOW_SUN_SHADOWS = getQuality().sunShadows || new URLSearchParams(location.search).get('shadows') === 'follow';
  // The shadow box stays at the origin unless follow is on, 600 m from where she plays, so the
  // pass drew nothing while every lit material still paid for shadow sampling. Off by default.
  if (!FOLLOW_SUN_SHADOWS) sun.castShadow = false;
  const sunRig = new THREE.Group();
  sunRig.add(sun, sun.target);
  scene.add(sunRig);

  // Pause menu quality setting (task 2) — default Medium on touch / High on desktop,
  // overridden by whatever was last saved. Applied immediately so the very first
  // frame already reflects it, not just future ones.
  let currentQuality = loadSavedQuality(touch || getEdition() !== 'desktop' ? 'medium' : 'high'); // 13 Dec, her call: Medium is the web default (lighter, smoother); a player's own saved choice still wins
  let { enableBloom, enableGrain } = applyQuality(currentQuality, { renderer, sun, isTouch: touch });

  // Fill light for shadow-side surfaces: cool sky above, warm ground-bounce below.
  // Needed because scene.environmentIntensity is kept low (see scene.js) to tame the
  // HDRI's very hot sun disk in specular reflections — that also dims the HDRI's own
  // diffuse IBL fill, so this hemisphere light replaces it explicitly.
  const hemiLight = new THREE.HemisphereLight(0x6f96c2, 0x8a6a45, 0.9);
  scene.add(hemiLight);
  // Art review 1 (bazaar row): the sun sits on the +x/+z side, so every -z-facing front (the whole bazaar row, shop
  // counters under the awning) was in flat shadow and read as a dark grey block. A weak warm bounce from the -z side, no
  // shadows, no draw call, lifts those faces without touching the sun's shadows.
  const bounceFill = new THREE.DirectionalLight(0xffe2b8, 0.55);
  bounceFill.position.set(-20, 14, -60);
  scene.add(bounceFill);

  const sky = createSky(sun.position, atmosphere);
  scene.add(sky);
  applyFog(scene, atmosphere);
  // S7 WIRING (shops-land): shops, trees, fields, canal, flag island, props of the approved map; ?layout=new only (no-op otherwise)
  // Boot-CPU pass (25 Nov): both builds run after the Play gate, in short slices behind the title (src/kit/lateBuild.js); the
  // first 3D frame waits for them (see onStart), and their new shaders compile as soon as each lands, not on the first frame.
  const compileLate = (g) => { try { const _rt = renderer.getRenderTarget(); renderer.setRenderTarget(composer.inputBuffer); renderer.compileAsync(g, camera, scene).catch(() => {}); renderer.setRenderTarget(_rt); } catch (e) { /* first frame compiles instead */ } };
  initShopsLand(scene, { camera }).then((land) => { if (land) { window.__s7land = land.group.userData.landHeightAt; requestColliderRebuild(); compileLate(land.group); } });
  // S7 WIRING (mapobjects): tubewells, channels, ponds, tank, tower, gate, field and yard props of the approved map; ?layout=new only (docs/s7/mapobjects.md)
  initMapObjects(scene, { camera }).then((mo) => { if (mo) { window.__s7mapobjHeight = mo.group.userData.heightAt; requestColliderRebuild(); compileLate(mo.group); } });
  farGo.then(() => import("./kit/mapSigns.js")).then((m) => m.initMapSigns(scene)).then((r) => { if (r) { requestColliderRebuild(); compileLate(r.group); } }).catch((e) => console.warn("map signs did not build", e)); // map new_sign boards, after Play
  farSlotsGo.then(() => import("./natureModels.js")).then((m) => m.initNature(scene)).catch((e) => console.warn("nature models did not build", e)); // stage 2: real tree, animal, pot and flower models after Play (src/natureModels.js)
  farSlotsGo.then(() => new Promise((r) => setTimeout(r, 4000))).then(() => import("./slimAssets.js")).then((m) => m.initSlim(scene)).catch((e) => console.warn("slim assets did not start", e)); // 5 Dec: free slim models placed from src/slimPlacements.js, after Play, idle only (src/slimAssets.js)
  farGo.then(() => new Promise((r) => setTimeout(r, 3500))).then(() => import("./utilityPoles.js")).then((m) => m.initUtilityPoles(scene)).then((r) => { if (r) { requestColliderRebuild(); compileLate(r.group); } }).catch((e) => console.warn("utility poles did not build", e)); // concrete poles + sagging wires along the main roads and lanes, after Play (src/utilityPoles.js)

  // Day-end sequence (item 13, stretch) — warms/lowers the sun as the errand
  // progresses; updated once per frame further down, once `quest` exists.
  const updateDayline = createDaylineController(sun, sky, scene);
  const night = createNightController({ sun, sky, scene, hemi: hemiLight, bounceFill, audio: null });
  if (new URLSearchParams(window.location.search).has('night')) night.set(true);
  window.__night = night; // proof shots / console

  // Load order (queue item 6): the hero zone (house/school/halwai/lane) and the
  // vehicles the player starts next to load eagerly — everything the loading screen
  // waits on. The field and background houses (visually distant, fog-hazed, not
  // needed for the errand) are built after the player has already started playing —
  // see loadDeferredContent() below, called from onStart.
  // One shared BuildingKit for the whole village (headroom pass, docs/parked.md) —
  // every building's trim/plinth/reveal/drainpipe/switchboard/step instances live in
  // the same 6 InstancedMeshes regardless of which building added them, instead of
  // each building group paying for its own copy of all 6. finalize()'d below, once
  // after the eager buildings (so hero zone + bazaar detail is visible immediately,
  // even before Play is clicked) and again after the deferred background houses.
  const buildingKit = new BuildingKit(400);

  const {
    group: heroZoneGroup,
    charpaiGroup: houseCharpaiGroup,
    handPumpGroup: houseHandPumpGroup,
    pumpWaterMesh,
    tulsiWaterMesh,
  } = buildHeroZone(scene, buildingKit);

  // docs/MISSIONS_PLAN.md item 5 / MAP.md: "Donation board on the school's outer
  // wall... Visible, readable, and it updates." Mounted on the one walkable
  // classroom's real west (exterior) wall — SCHOOL_ROOM's own door is on the east
  // side (SCHOOL_ROOM_DOOR_X), so the west face is unambiguously outer. Async (see
  // createDonationBoard's own doc comment) — same .then()/.catch() pattern
  // src/bazaar.js's buildBazaarSignboards() already uses.
  await yieldToMain(); // boot-CPU slice point (25 Nov): hand the thread back so no single task runs long
  createDonationBoard({ x: SCHOOL_ROOM.cx - SCHOOL_ROOM.w / 2 - 0.18, y: 2.2, z: SCHOOL_ROOM.cz }, -Math.PI / 2)
    .then((board) => heroZoneGroup.getObjectByName('school_compound').add(board)) // built square, rides the turned school group
    .catch((err) => console.error('Failed to build the donation board', err));

  // A-2c diegetic wayfinding: direction signposts at lane junctions + the chowk notice board (src/wayfinding.js; labels come from PLACES).
  createWayfinding()
    .then((wf) => { scene.add(wf); initStaticColliders(scene); })
    .catch((err) => console.error('Failed to build the wayfinding signs', err));

  // 3 Dec road signs (src/roadSigns.js): a few bilingual warning boards at the school zone and the chowk, built lazily after boot.
  farSlotsGo.then(() => import('./parkedOwners.js')).then((m) => m.releaseParkedOwners(gateSpawns)).catch(() => {}); // 9 Dec: before Play only owners within 60 m of a spawn load their model; the rest after the press (makeBystanders timer)
  farSlotsGo.then(() => { import('./birds.js').then((m) => m.createBirds(scene)).catch((err) => console.error('Failed to build the perched pigeons', err)); }); // 4 Dec perched pigeons (src/birds.js), model fetched ~4 s after boot
  farGo.then(() => import('./roadSigns.js')).then((m) => m.createRoadSigns()).then((g) => { scene.add(g); initStaticColliders(scene); }).catch((err) => console.error('Failed to build the road signs', err));

  // The map's "To the city" boards at the highway ends and the posts at the back-lane mouths (src/mapGates.js).
  createMapGates()
    .then((g) => { scene.add(g); initStaticColliders(scene); })
    .catch((err) => console.error('Failed to build the map gates', err));

  // Places V1 locations (item 9) on the lanes near the hero zone — neither has a
  // LAYOUT.md, dimensions/names read off the reference orthographic images instead
  // (see docs/parked.md). The tea stall stays on the house-school lane where item 9
  // put it; the general store moved (headroom-pass item 3, docs/parked.md) onto the
  // lane between the hero zone and the bazaar (buildBazaarLane()'s own BEND
  // waypoint, src/bazaar.js), east of it, facing the lane.
  const shopsGroup = new THREE.Group();
  shopsGroup.name = 'shops';
  const TEA_SHOP_POS = (() => { // 26 Nov: no building on a road. The map's tea stall corner touched cross_road and chauraha_ring; slide the whole stall (all its parts read this one position) clear
    const p0 = pt('teastall'); if (!isNewLayout()) return p0;
    return p0; /* 25 Nov: back on the map spot (593.5,6.9). Roads now match the map exactly and the spot is 3.6 m clear of the cross road and 3 m clear of the ring (the earlier 9 m move was a workaround for the old, wider roads) */
  })();
  const TEA_SHOP_ROT = Math.PI + ANCHORS.teastall.ry; // 7 Nov road-front audit: was +PI/2 (facing east at the chaat cart); the map's front path runs north to the cross road, so the counter faces north
  const STORE_POS = pt('store');
  const STORE_ROT = Math.PI + ANCHORS.store.ry; // 7 Nov road-front audit: was -PI/2 (facing west); the map's front path runs north to the lane east of the square, so the counter faces north
  // steam over the tea stall's kettle + big pot (art review 1). Model-local (x, wz) -> world via the stall's yaw (PI/2: x' = wz, z' = -x).
  const teaW = (lx, lz) => ({ x: TEA_SHOP_POS.x + lx * Math.cos(TEA_SHOP_ROT) + lz * Math.sin(TEA_SHOP_ROT), z: TEA_SHOP_POS.z - lx * Math.sin(TEA_SHOP_ROT) + lz * Math.cos(TEA_SHOP_ROT) }); // stall-local (x, front) -> world, follows the stall's yaw
  const teaSteam = createSteam([{ ...teaW(-0.3, 0.7), y: 1.3 }, { ...teaW(-0.97, 0.76), y: 1.5 }].map((p) => ({ x: p.x, y: p.y, z: p.z })));
  scene.add(teaSteam.points);
  // live fire under the halwai's two kadhais (bhatti centres from tools/blender/build_halwai.py: x = centre - 2.25 + 0.495, z = +-1.15, rim y ~1.45)
  const halwaiFire = createHalwaiFire([-1.15, 1.15].map((dz) => ({ ...halwaiXZ(HALWAI_CENTER.x - 1.755, HALWAI_CENTER.z + dz), y: 1.45 })));
  scene.add(halwaiFire.points);
  for (const l of halwaiFire.lights) scene.add(l); // warm flicker-light per bhatti, toggled with the fire points below
  // Blender tea stall + general store (2026-10-21, docs/tea-stall-checklist.md / docs/general-store-checklist.md):
  // the code-built walls/roofs/counters/posts/goods are now the INVISIBLE collision backing in 'tea_old' + 'store_old'
  // ('tea_old' / 'store_old', kept un-merged by the village-wide merge, hidden by the slots below); tools/blender/build_tea_stall.py and
  // build_general_store.py draw what you see. The code signboards (src/signboards.js) stay.
  const teaOld = new THREE.Group();
  teaOld.name = 'tea_old';
  teaOld.add(buildTeaStall(TEA_SHOP_POS, TEA_SHOP_ROT));
  teaOld.add(buildShopWalls(TEA_SHOP_POS, TEA_SHOP_ROT, STORE_POS, STORE_ROT, 'tea'));
  teaOld.add(buildShopRoofs(TEA_SHOP_POS, TEA_SHOP_ROT, STORE_POS, STORE_ROT, 'tea'));
  teaOld.add(buildShopCounters(TEA_SHOP_POS, TEA_SHOP_ROT, STORE_POS, STORE_ROT, 'tea'));
  shopsGroup.add(teaOld);
  const storeOld = new THREE.Group();
  storeOld.name = 'store_old';
  storeOld.add(buildGeneralStore(STORE_POS, STORE_ROT));
  storeOld.add(buildShopWalls(TEA_SHOP_POS, TEA_SHOP_ROT, STORE_POS, STORE_ROT, 'store'));
  storeOld.add(buildShopRoofs(TEA_SHOP_POS, TEA_SHOP_ROT, STORE_POS, STORE_ROT, 'store'));
  storeOld.add(buildShopCounters(TEA_SHOP_POS, TEA_SHOP_ROT, STORE_POS, STORE_ROT, 'store'));
  storeOld.add(buildGeneralStoreGoods(STORE_POS, STORE_ROT));
  shopsGroup.add(storeOld);

  // Item 4 ("keep building the village") — 3 more abadi-core locations from
  // MAP.md's "Places inside the abadi" list: post office, ration shop, atta
  // chakki. Placed on open ground just west of the bazaar lane's own
  // START->BEND run (src/bazaar.js's BAZAAR_LANE_BEND {-58,22} /
  // BAZAAR_LANE_ARRIVE {-58,8}, lane width 6, west edge at x=-61), all facing
  // east (+X) toward it — a small new cluster distinct from the general-
  // store/tea-stall pair further north and the bazaar row further
  // west/south. No walkable interior (none feeds a quest).
  //
  // Bugfix (world-validator check 1/7): originally x=-65 — "4m clear of the
  // lane's own west edge" was the only clearance actually checked at the
  // time (via spawn-check.js/collider-audit.js, neither of which looks at
  // NPCs). These 3 buildings are rotated 90 degrees to face the lane, which
  // SWAPS which local dimension extends along world X — each building's
  // real local `d` (depth, ~3m) becomes its world-X extent, not `w`. At
  // x=-65 that put ration_shop's own east wall past BAZAAR_EAST_X=-64,
  // overlapping unit 8's shopkeeper. First fix moved it to x=-70 — but that
  // was STILL within the bazaar row's own x-span (BAZAAR_WEST_X=-100 to
  // BAZAAR_EAST_X=-64) and every one of the row's 8 shopkeepers stands at
  // the SAME z (BAZAAR_FRONT_Z+SHOPKEEPER_DEPTH=15.5, src/bazaarLife.js),
  // spaced only 4.5m apart in x (bazaarUnitCx) — a 3m-wide wall collider
  // anywhere in that x-range clips some unit's shopkeeper, just not
  // necessarily the same one (confirmed: x=-70's ration_shop collider,
  // [-71.5,-68.5]x[12.2,15.8], now clipped unit 6 at (-70.75,14.5) instead
  // of unit 7 — a different NPC, same bug class). The real fix is to get
  // the whole cluster OUT of the row's x-span and its z-band entirely, not
  // nudge within it: moved south along the bazaar approach lane corridor
  // (still facing +x toward it), to an area verified clear by direct
  // minDistanceToColliders probing with the real building half-extents
  // (tmp/scan-newshops-area.mjs + tmp/verify-newshops-reloc2.mjs) — 3.4m+
  // clearance at every one of the 3 new centres.
  // 1 Nov map move: the old combined post/ration/chakki model and its code shells are no longer built; the map-placed v2 yards
  // (src/stagedPlaces.js yard_post / yard_ration / yard_chakki) stand at these anchors, with collision derived from their models.
  const POST_OFFICE_POS = pt('post');
  const RATION_SHOP_POS = pt('ration');
  const ATTA_CHAKKI_POS = pt('chakki');
  scene.add(shopsGroup);
  // Postmaster behind the counter window (capsule stand-in until the 3D people arrive; local +z = world +x here)
  const postmasterNpc = createNPC(0x6a7a8a, localPt('post', 0, 0.2), ANCHORS.post.ry + Math.PI, 'npc_postmaster');
  // Indoor capsule: its shadow pass costs a draw call the bazaar view (at the 150 ceiling) cannot spare; the interior is shaded anyway.
  postmasterNpc.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  scene.add(postmasterNpc);
  // Miller beside the flour mill in the atta chakki (capsule stand-in until the 3D people arrive)
  const millerNpc = createNPC(0x8a7a5a, localPt('chakki', 0.6, 0.4), ANCHORS.chakki.ry + Math.PI, 'npc_miller');
  millerNpc.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  scene.add(millerNpc);

  // Petrol pump attendant beside the east pump island (capsule stand-in until the 3D people arrive)
  scene.add(createNPC(0x4a6a8a, { x: 189.4 + OLD_SHIFT.x, z: 6.4 }, Math.PI / 2, 'npc_pump_attendant'));

  // Shop interactions (this task) — the shared "buy", at each shop's own open
  // counter side. The general store's is also errand 3's purchase step (see
  // src/interactions.js's registerShopBuy doc comment).
  { // buy points sit 2.5 m in front of each counter, in the shop's own frame (7 Nov: both now face north)
    const fw = (pos, rot, lx, lz) => new THREE.Vector3(pos.x + lx * Math.cos(rot) + lz * Math.sin(rot), 0, pos.z - lx * Math.sin(rot) + lz * Math.cos(rot));
    registerShopBuy('general_store', fw(STORE_POS, STORE_ROT, 1.4, 2.5));
    registerShopBuy('tea_stall', fw(TEA_SHOP_POS, TEA_SHOP_ROT, 0, 2.5));
  }
  // NEW_SHOPS_ROT = +PI/2 faces +X (forward=(-sin(yaw),0,-cos(yaw)), this
  // game's convention — see tools/trolley-drive-test.js's own derivation),
  // opposite of STORE_ROT's -X, so the interaction point sits on the +X side
  // here, not -X like the general store's.
  registerShopBuy('post_office', (({ x, z }) => new THREE.Vector3(x, 0, z))(localPt('post', 0, 3.0)));
  registerShopBuy('ration_shop', (({ x, z }) => new THREE.Vector3(x, 0, z))(localPt('ration', 0, 3.0)));

  // Signboards (item 10) — not awaited inline (same reasoning as loadEnvironment
  // below: don't block the rest of scene setup on an async step); both boards share
  // one atlas texture/mesh, added once the canvas + font are ready.
  buildSignboards(
    {
      position: TEA_SHOP_POS,
      rotationY: TEA_SHOP_ROT,
      width: TEA_DIMS.w - 0.4,
      depth: TEA_DIMS.d,
      // Bugfix (docs/FINISH_LINE.md Step B, real in-game third-person chase
      // camera, not a close-up — tools/signboard-8m-check.mjs): the flat roof
      // (buildShopRoofs, centred at postH+0.06=2.66, 0.12 thick, so its top
      // sits at ~2.72) overhangs 0.35m past the kiosk's own front edge on
      // every side, well past where the old boardY(postH+0.35=2.95, bottom
      // edge 2.70) put the sign — from the real camera's realistic upward
      // viewing angle at 8m, that nearer, slightly-lower roof edge occluded
      // the sign's own lower (English) line almost entirely, leaving only a
      // sliver of the Devanagari line above it legible. +0.65 instead of
      // +0.35 clears the roof top with real margin (bottom edge ~3.0, 0.3m
      // above the roof) — confirmed by re-running the same real-camera check.
      boardY: 3.0, // stands on the Blender stall's sloped tin roof front (roof top there ~2.6): bottom edge 2.75 clears it, no support frame
      hi: 'शर्मा चाय की दुकान',
      en: 'Sharma Tea Stall',
    },
    {
      position: STORE_POS,
      rotationY: STORE_ROT,
      width: STORE_DIMS.w - 0.6,
      depth: STORE_DIMS.d,
      boardY: STORE_DIMS.h - 0.48, // art review 1: the Blender tin roof slopes through the old y=3.1 board; 2.72 sits just under the roof lip, fully visible
      hi: 'गुप्ता जनरल स्टोर',
      en: 'Gupta General Store',
    }
  )
    .then((mesh) => shopsGroup.add(mesh))
    .catch((err) => console.error('Failed to build signboards', err));

  // Gupta General Store stock: real-shaped printed goods, one merged mesh (src/shopGoods.js), replaces the Blender box packets.
  // The tea stall's stock is folded into the same mesh (same atlas material) so it costs no extra draw call.
  shopsGroup.add(mergeGoodsMeshes([
    generalStoreGoods(new THREE.Matrix4().makeRotationY(STORE_ROT).setPosition(STORE_POS.x, 0, STORE_POS.z)),
    teaStallGoods(new THREE.Matrix4().makeRotationY(TEA_SHOP_ROT).setPosition(TEA_SHOP_POS.x, 0, TEA_SHOP_POS.z)),
  ], 'general_store_stock'));
  await yieldToMain(); // boot-CPU slice point (25 Nov): hand the thread back so no single task runs long
  shopsGroup.add(halwaiGoods(new THREE.Matrix4().makeRotationY(HALWAI_YAW).setPosition(HALWAI_CENTER.x, 0, HALWAI_CENTER.z)));
  // Bugfix (world-validator check 2, 23 Nov): the general store's outside soda bottles were floating at y=0.3
  // with no crate drawn under them. Real CC0 crate model, see src/shopGoods.js's loadSodaCrate.
  loadSodaCrate(new THREE.Matrix4().makeRotationY(STORE_ROT).setPosition(STORE_POS.x, 0, STORE_POS.z))
    .then((mesh) => shopsGroup.add(mesh))
    .catch((err) => console.error('Failed to build the general store soda crate', err));

  // Halwai fascia board (FEEDBACK 24 Oct item 1: the stall had none). Bilingual, English dominant, on the front fascia.
  {
    // The school gate board shares this mesh (same atlas/material): one draw call for both, the hero view is at the 150 ceiling.
    const halwaiBoard = placeBoardsMesh([
      { id: 'halwai', ...halwaiXZ(HALWAI_CENTER.x, HALWAI_CENTER.z + 3.1), y: 3.55, ry: HALWAI_YAW, w: 3.6 },
      { id: 'school', ...schoolPt(0, -12), y: 3.05, ry: Math.PI + SCHOOL_YAW, w: 4.2 }, // over the school's south gate, faces the lane
    ], 'halwai_board');
    shopsGroup.add(halwaiBoard);
  }

  // Bazaar row (new request) — Places V1/bazaar_row/LAYOUT.md is the authority; see
  // src/bazaar.js for the full build. Real gameplay content (not distant scenery), so
  // built eagerly with the rest of the hero zone, not deferred like the field/
  // background houses.
  // Map turn 4.8 deg: the row (shell, counters, interiors, goods) is built square and turned as ONE piece (src/turn.js); the
  // chowk, lane and signboard mesh stay in the outer group. Colliders follow via userData.turn (collision.js, mergeUtils.js).
  const bazaarGroup = new THREE.Group();
  bazaarGroup.name = 'bazaar_row';
  const bazaarRow = buildBazaarRow(buildingKit);
  bazaarGroup.add(bazaarRow);
  scene.add(bazaarGroup);
  bazaarRow.add(buildBazaarCountersAndShutters());
  bazaarRow.add(buildBazaarInteriors());
  bazaarRow.add(buildBazaarKiranaGoods());
  turnBazaarGroup(bazaarRow);

  // Chowk (item 4) — the second tea stall (Places V1/tea_stall_chowk/), a chabutra,
  // benches, a few plastic chairs, east of the bazaar row with open ground left
  // around it for future content.
  if (!isNewLayout()) bazaarGroup.add(buildTeaStallChowk()); // S7 WIRING (layout): no chowk tea stall on the approved map (the TV house stands there)
  const chowkPlaza = buildChowkPlaza();
  applyTurn(chowkPlaza, CHOWK_PLAZA.x, CHOWK_PLAZA.z, CHOWK_TURN_DEG); // map turn 5 deg about the plaza centre
  bazaarGroup.add(chowkPlaza);

  // Item 5 — the lane extension itself (a bumpy, curved strip, never a straight
  // ribbon), connecting the existing hero-zone lane to the bazaar/chowk.
  bazaarGroup.add(buildBazaarLane());
  // Item 2a (draw-call budget) — the chowk tea stall's sign now shares the bazaar's
  // own signboard atlas/mesh (one draw call instead of two); see buildBazaarSignboards().
  buildBazaarSignboards()
    .then((mesh) => bazaarGroup.add(mesh))
    .catch((err) => console.error('Failed to build bazaar signboards', err));

  // Shop interactions (this task) — one shared "buy" at every bazaar counter except
  // kirana (has its own dedicated wheat-errand interaction, src/interactions.js),
  // sabzi/bangle (their own signature interactions), and tailor (M5's kurta pickup,
  // docs/STORY.md). Position: same "just outside the counter" distance kirana's own
  // point uses.
  let DARZI_POSITION = null;
  await yieldToMain(); // boot-CPU slice point (25 Nov): hand the thread back so no single task runs long
  BAZAAR_UNITS.forEach((unit, idx) => {
    const at = bazaarXZ(bazaarUnitCx(idx), BAZAAR_FRONT_Z - 1.5);
    const pos = new THREE.Vector3(at.x, 0, at.z);
    if (unit.trade === 'kirana') return;
    if (unit.trade === 'sabzi') registerSabziWeighing(pos);
    else if (unit.trade === 'bangle') registerBangleTryOn(pos);
    else if (unit.trade === 'tailor') {
      DARZI_POSITION = pos;
      registerDarziKurta(pos);
    } else registerShopBuy(unit.trade, pos);
  });

  // NPC life in the bazaar (this task's item 2) — one shared InstancedMesh, see
  // src/bazaarLife.js.
  createStaticPeople(scene); // before the people lists are filled: registers the figure meshes and the lazy loader (src/staticPeople.js)
  const bazaarLife = createBazaarLife({ getExtraBoxes: () => otherVehicleBoxes(null) });
  let men = null; // 3 Dec: men bystanders (src/menBystanders.js)
  let kids = null; // 3 Dec: child bystanders (src/kidsBystanders.js)
  let women = null; // 2 Dec: women bystanders (src/womenBystanders.js), created after Play
  let roaming = null; // created in onStart (after Play): no vehicle file is requested before the Play gate
  scene.add(bazaarLife.mesh);
  await yieldToMain(); // boot-CPU slice point (25 Nov): hand the thread back so no single task runs long
  createLifeScenes(scene); // carrom, radio charpai, open-air barber in the chaupal corners (src/lifeScenes.js)
  await yieldToMain(); // boot-CPU slice point (25 Nov): hand the thread back so no single task runs long
  if (!isNewLayout()) createChaurahaEdges(scene); // 25 Nov (her order, no object on a road): the old chauraha edge shops/houses/people are leftovers; the final map has its own shops and houses there
  await yieldToMain(); // boot-CPU slice point (25 Nov): hand the thread back so no single task runs long
  createLifeScenes2(scene); // net charpai, rangoli, kids' games, pump queue, TV doorway (src/lifeScenes2.js)
  await yieldToMain(); // boot-CPU slice point (25 Nov): hand the thread back so no single task runs long
  createSmallShops(scene); // bookstall, CD/cassette shop, mithai shop by the chowk (src/smallShops.js)
  await yieldToMain(); // boot-CPU slice point (25 Nov): hand the thread back so no single task runs long
  createMilkCentre(scene); // milk collection centre: shed, cans, scale, queue, cyclist (src/milkCentre.js)
  await yieldToMain(); // boot-CPU slice point (25 Nov): hand the thread back so no single task runs long
  createMainRoadLife(scene); // ON 8 Nov: scenes visible from the road (docs/shots/mainroad-2026-11-08b); collision-test 11150 solids 1 failed (signboard x324 z-208, fails at HEAD too); the wood cell x610.2 z-37.5 did not reproduce in 2 runs
  await yieldToMain(); // boot-CPU slice point (25 Nov): hand the thread back so no single task runs long
  createArmFrontage(scene); // src/armFrontage.js
  await yieldToMain(); // boot-CPU slice point (25 Nov): hand the thread back so no single task runs long
  createMainRoadFrontage(scene); // src/mainRoadFrontage.js (after armFrontage: reads its placements)
  await yieldToMain(); // boot-CPU slice point (25 Nov): hand the thread back so no single task runs long
  createGullyLife(scene); // the two gullies off the chauraha (src/gullyLife.js)
  await yieldToMain(); // boot-CPU slice point (25 Nov): hand the thread back so no single task runs long
  if (!isNewLayout()) createRoadEvents(scene); // cow in the road, goat herd, sleeping dogs, tied buffalo (src/roadEvents.js) /* 25 Nov, her order: the final map is the only spec; this builder places old-layout objects at fixed old coordinates that the map does not have (see docs/layout/FINAL_MAP.md) */
  await yieldToMain(); // boot-CPU slice point (25 Nov): hand the thread back so no single task runs long
  createRoofMonkeys(scene); // 3 monkeys on kit-house roof tanks (src/roofMonkeys.js)
  await yieldToMain(); // boot-CPU slice point (25 Nov): hand the thread back so no single task runs long
  createAnimalsExtra(scene); // wallowing pond buffaloes + dhobi, monkeys on the water tank (src/animalsExtra.js)
  await yieldToMain(); // boot-CPU slice point (25 Nov): hand the thread back so no single task runs long
  if (!isNewLayout()) createVendors(scene); // street vendors round the chowk (src/vendors.js) /* 25 Nov, her order: the final map is the only spec; this builder places old-layout objects at fixed old coordinates that the map does not have (see docs/layout/FINAL_MAP.md) */
  await yieldToMain(); // boot-CPU slice point (25 Nov): hand the thread back so no single task runs long
  if (!isNewLayout()) createVendors2(scene); // paan kiosk, sugarcane juice cart, knife grinder (src/vendors2.js) /* 25 Nov, her order: the final map is the only spec; this builder places old-layout objects at fixed old coordinates that the map does not have (see docs/layout/FINAL_MAP.md) */
  await yieldToMain(); // boot-CPU slice point (25 Nov): hand the thread back so no single task runs long
  if (!isNewLayout()) createNostalgia(scene); // nostalgic objects (src/nostalgia.js) /* 25 Nov, her order: the final map is the only spec; this builder places old-layout objects at fixed old coordinates that the map does not have (see docs/layout/FINAL_MAP.md) */
  await yieldToMain(); // boot-CPU slice point (25 Nov): hand the thread back so no single task runs long
  await yieldToMain(); // boot-CPU slice point (25 Nov): hand the thread back so no single task runs long
  await yieldToMain(); // boot-CPU slice point (25 Nov): hand the thread back so no single task runs long
  if (!isNewLayout()) createVillageOddities(scene); // section 11 oddities: half-built house, sand/bricks, scaffold, well, mazar, shamiana (src/villageOddities.js) /* 25 Nov, her order: the final map is the only spec; this builder places old-layout objects at fixed old coordinates that the map does not have (see docs/layout/FINAL_MAP.md) */
  await yieldToMain(); // boot-CPU slice point (25 Nov): hand the thread back so no single task runs long
  if (!isNewLayout()) createVillageFixtures(scene); // section 11 leftover: new pukka house beside the crumbling kachcha one (src/villageFixtures.js) /* 25 Nov, her order: the final map is the only spec; this builder places old-layout objects at fixed old coordinates that the map does not have (see docs/layout/FINAL_MAP.md) */
  await yieldToMain(); // boot-CPU slice point (25 Nov): hand the thread back so no single task runs long
  createVillageFurniture2(scene); // transformer + pole line, parked bullock cart, painted school/anganwadi walls (src/villageFurniture2.js)
  await yieldToMain(); // boot-CPU slice point (25 Nov): hand the thread back so no single task runs long
  createVillageFurniture3(scene); // bhootiya ghar round the pond peepal, panchayat notices, kiln chimney smoke (src/villageFurniture3.js)
  await yieldToMain(); // boot-CPU slice point (25 Nov): hand the thread back so no single task runs long
  createVillageFurniture4(scene); // roadside majar under the johad neem, paper kites snagged in trees and on the transformer wire (src/villageFurniture4.js)
  await yieldToMain(); // boot-CPU slice point (25 Nov): hand the thread back so no single task runs long
  createVillageFurniture(scene); // kites on wires, scarecrows, thresher, jhoola, chaff cutter (src/villageFurniture.js)
  await yieldToMain(); // boot-CPU slice point (25 Nov): hand the thread back so no single task runs long
  createWallWriting(scene); // wall writing and small stories (src/wallWriting.js)

  // Item 2 (new request) — village mandir + flower stall, east of the hero zone and
  // north of the field/track, reachable by a lane spur (item 4). See src/temple.js
  // for the full build and docs/parked.md for the placement reasoning.
  const templeGroup = new THREE.Group();
  templeGroup.name = 'temple_area';
  const templeTurned = new THREE.Group(); // map turn 1.5 deg: temple + its props are built square and turned as one piece
  templeTurned.name = 'temple_turned';
  templeTurned.add(buildTemple(buildingKit));
  templeTurned.add(buildTempleProps());
  turnTempleGroup(templeTurned);
  templeGroup.add(templeTurned);
  templeGroup.add(buildFlowerStall());
  templeGroup.add(buildTempleLane());
  scene.add(templeGroup);

  // First flush of the shared kit — makes hero zone + bazaar trim/plinth/etc visible
  // right away (including behind the title screen, before Play is clicked). A second
  // flush happens in loadDeferredContent() once the background houses have added
  // their own pieces to the same kit.
  buildingKit.finalize(scene);

  // Bugfix (real playtest bug — the trolley spawned inside the general store with
  // zero player input): spawnVehicles() below needs real, current static colliders
  // to place the trolley safely, but initStaticColliders() used to run much later
  // (inside loadDeferredContent(), after background houses/field load) — so
  // STATIC_COLLIDERS was still empty at spawn time and any collision check there
  // was a silent no-op. Every building that matters for vehicle spawn placement
  // (hero zone, shops incl. the general store, bazaar, temple) is already built
  // and tagged by this point, so build the collider list now; loadDeferredContent()
  // still rebuilds it again once background houses/field are added, picking up
  // the complete final set for real gameplay.
  initStaticColliders(scene);

  const vehicles = spawnVehicles(scene);
  const tractorVehicle = vehicles.find((v) => v.preset.kind === 'tractor'); // 6 Dec travel-switch icon: the one tractor already in the world, teleported to the player instead of walked to
  await yieldToMain(); // boot-CPU slice point (25 Nov): hand the thread back so no single task runs long
  const _csEntries = [], _csPool = [], _csTrolley = { x: 0, z: 0, radiusX: 1.2, radiusZ: 1.8 }; // contact-shadow scratch, reused every frame

  // Item 3 (real playtest bug — the trolley spawned inside the general store
  // with zero player input, never caught because every existing test only
  // ever checked position after a teleport, never the real spawn path) — a
  // loud, ONE-TIME startup assertion, separate from devCheckPenetration()'s
  // ongoing per-frame guard (which starts later, inside the tick loop, long
  // after this moment). Runs right here, the instant every vehicle's spawn
  // position is final and STATIC_COLLIDERS is known — before a single frame of
  // gameplay, before the title screen is even interactive. console.error (not
  // .warn): a vehicle spawning inside a building is a shipped bug, not a
  // transient physics graze. Checks each vehicle's own real oriented footprint
  // (actual body half-extents/yaw, not an approximating circle) and the
  // trolley's real bed footprint.
  if (isDevMode()) {
    for (const v of vehicles) {
      const p = v.preset;
      const hit = orientedBoxOverlapsAnyBox(v.group.position, v.group.rotation.y, p.body.w / 2, p.body.d / 2, STATIC_COLLIDERS);
      if (hit) {
        console.error(
          `[spawn guard] ${v.group.name} spawned overlapping a static collider: pos=(${v.group.position.x.toFixed(2)},${v.group.position.z.toFixed(2)}) box=X[${hit.minX.toFixed(2)},${hit.maxX.toFixed(2)}] Z[${hit.minZ.toFixed(2)},${hit.maxZ.toFixed(2)}]`
        );
      }
      if (v.trolley) {
        const t = v.trolley;
        const thit = orientedBoxOverlapsAnyBox(t.group.position, t.group.rotation.y, TROLLEY_HALF_WIDTH, TROLLEY_HALF_LENGTH, STATIC_COLLIDERS);
        if (thit) {
          console.error(
            `[spawn guard] trolley spawned overlapping a static collider: pos=(${t.group.position.x.toFixed(2)},${t.group.position.z.toFixed(2)}) box=X[${thit.minX.toFixed(2)},${thit.maxX.toFixed(2)}] Z[${thit.minZ.toFixed(2)},${thit.maxZ.toFixed(2)}]`
          );
        }
      } else if (v.preset.kind === 'tractor') {
        console.error('[spawn guard] tractor spawned without a trolley attached — the trolley spawn position must be blocked (see Vehicle.attachTrolley()).');
      }
    }
  }

  const player = createPlayer();
  // S7 WIRING (perf): distance shadows + world growing east under ?layout=new (docs/s7/perf.md)
  initPerfS7({ scene, sun, player });
  // Opening spawn + camera facing — chosen (not the original (-48,25) facing north,
  // which pointed the chase camera straight at the house block's solid, gapless
  // south wall from 7m away, filling most of the opening frame with one flat
  // surface) by comparing real untouched-camera screenshots of several candidates
  // — see docs/shots/opening/ for the before/after and the two runners-up.
  // House/lane/every building stayed exactly where they are; only the spawn point
  // and the camera's own initial yaw moved.
  // 25 Nov (her order): a new game starts on the HIGHWAY, riding in on the cycle, facing the Welcome gate (place new_gate, pillars
  // (599.9,-114.8)/(610.0,-111.2), centre (605.0,-113.0), its face turned 20 deg off north: n = (0.341,-0.940)). Spawn = gate centre + 9 m
  // along n = (608.0,-121.5): the highway centre there is z -124.4 (11 m wide, road z -129.9..-118.9), so this is the village-side lane,
  // 2.6 m inside the south edge. Yaw 2.793 = looks along -n (south-south-west) so the gate and main_road beyond fill the first frame.
  // Layout-old keeps the old square spawn. Saved games keep their saved position; ?at= overrides below.
  const OPENING_SPAWN = isNewLayout() ? { x: 608.0, z: -121.5 } : { x: 4 + OLD_SHIFT.x, z: 27 }; // old: the paved village square, by the peepal and the chowk
  const OPENING_YAW = isNewLayout() ? 2.793 : 2.9;
  player.position.set(OPENING_SPAWN.x, 0, OPENING_SPAWN.z);
  { // review link: ?at=x,z starts the player at a given spot (24 Nov, her rule: every new model review link drops her right next to it)
    const at = new URLSearchParams(window.location.search).get('at');
    const [ax, az] = at ? at.split(',').map(Number) : [];
    if (Number.isFinite(ax) && Number.isFinite(az)) { OPENING_SPAWN.x = ax; OPENING_SPAWN.z = az; player.position.set(ax, 0, az); }
  }
  scene.add(player);
  const playerCycle = createPlayerCycle(player);
  // Wheels sit on the ground, never in it (9 Nov playtest S3). G3 (10 Nov): also on the road / lane surfaces, which stand 1-8 cm
  // proud of the ground plane with bumps, read from the settle scheduler's cached grid (no raycast); a kerb is climbed, a plinth is not.
  playerCycle.setGroundProbe((x, z, y) => Math.max(groundHeightAt(x, z, y), moverSurfaceAt(scene, x, z, y, 0.25)));

  // 25 Nov (her order: first scene = the bicycle only; vehicles load after Play): ice-cream carts, parked scooters and the jeep were boot loads that the Play gate waited for (about 0.5 MB, none near the new highway spawn).
  farSlotsGo.then(() => { createIceCreamCarts(scene); createScooters(scene); import('./jeep.js').then((m) => m.createJeep(scene)); }); // src/iceCreamCarts.js, src/scooters.js, src/jeep.js
  // 8 Dec (bug bash row 34): the Chowkidar sits on a plastic chair beside the welcome gate, always, and greets whoever rides or walks in (src/chowkidarGate.js, spot from the map's own gate: src/chowkidarSpot.js)
  let chowkidarGate = null;
  farGo.then(() => import('./chowkidarGate.js')).then((m) => { chowkidarGate = m.createChowkidarGate(scene, { getPlayerPos: () => (mountedVehicle ? mountedVehicle.group.position : player.position), groundAt: (x, z, y) => groundHeightAt(x, z, y || 0), toast: (en, hi, ms) => freeRoam.toast(en, hi, ms), canGreet: () => !dialogue.isOpen, onBuilt: (g) => { requestColliderRebuild(); compileLate(g); } }); }).catch((e) => console.warn('chowkidar did not start', e));

  // Errand NPCs (item 1/3 brief) — positioned to match the interaction points
  // in src/interactions.js. Maa/halwai are now the real code-built characters
  // (docs/FINISH_LINE.md Step 2, src/characters.js) — a capsule no longer.
  const maaBuilt = buildCharacterNpc('maa', MAA_POSITION, spot('house_yaw', 0), 'npc_maa'); // S7 WIRING (missions): facings turn with the house
  const maaNpc = maaBuilt.root;
  scene.add(maaNpc);
  const maaAnim = { root: maaNpc, animate: maaBuilt.animate, prev: maaNpc.position.clone() };
  const halwaiBuilt = buildCharacterNpc('halwai', HALWAI_NPC_POSITION, Math.PI / 2 + HALWAI_YAW, 'npc_halwai');
  const halwaiNpc = halwaiBuilt.root;
  scene.add(halwaiNpc);
  // Dada — stationary in the courtyard near Maa, per docs/FINISH_LINE.md's
  // People section ("Maa and Dada at the house"). A few metres clear of her
  // own 2-point waypoint loop (below) and of the house wall.
  const DADA_POSITION = spot('dada', { x: MAA_POSITION.x + 3, z: MAA_POSITION.z }); // S7 WIRING (missions): carried with the turned house
  const DADA_YAW = spot('house_yaw', -Math.PI / 2); // S7 WIRING (missions)
  const dadaBuilt = buildCharacterNpc('dada', DADA_POSITION, DADA_YAW, 'npc_dada');
  const dadaNpc = dadaBuilt.root;
  scene.add(dadaNpc);
  const dadaAnim = { root: dadaNpc, animate: dadaBuilt.animate, prev: dadaNpc.position.clone() };

  // Third errand (this task) — Pitaji, stationary near the tractor/sack pile, and
  // the sack pile itself (folds into the hero zone's own vertex-coloured 'wood'
  // family, so it costs nothing extra — see src/wheatErrand.js).
  const pitajiNpc = createNPC(0x4a5a3a, PITAJI_POSITION, spot('house_yaw', Math.PI), 'npc_pitaji'); // S7 WIRING (missions)
  scene.add(pitajiNpc);

  // M8 (docs/STORY.md) — Dadi. Not in STORY.md's own written dialogue (the ending
  // scene's lines are Dada/Maa/sister/Pitaji only), but docs/FINISH_LINE.md's People
  // and Story sections both separately require her presence ("Mission cast present
  // in person: ... Dadi", "the whole family including Dada and Dadi together on the
  // roof") — so she's there, silently, same tier as the other plain-capsule NPCs
  // (child/teacher/sister/pitaji), not a new built character (the TRIPO people
  // decision was "no more code people", not "no more NPCs of any kind").
  const dadiNpc = createNPC(0x8a5a6e, { ...houseAt(0, 9) }, 0, 'npc_dadi'); // hidden until the ending / free roam move her; parked on bare ground at y 0 (houseAt(0, 0) is on the 6 cm courtyard floor, which the grounding checks read as floating, 9 Nov)
  dadiNpc.visible = false;
  scene.add(dadiNpc);
  const sackCarrier = createSackCarrier(player);
  heroZoneGroup.add(buildSackPile());

  // NPC life (item 8) — simple waypoint loops, no pathfinding. Maa wanders two spots
  // in the courtyard (one of them her interaction point); the halwai stirs in place
  // over the kadhai; a child walks the lane between the house and the school. The
  // child's middle waypoint is offset west of the halwai's own footprint on purpose —
  // a straight house-to-school line would clip straight through that building (see
  // docs/parked.md).
  // 3 Dec: the scripted walkers join the crowd registry (src/crowd.js): bystanders avoid them, and they avoid bystanders (small boxes in their resolver)
  const cwMaa = crowdMod.person(3), cwChild = crowdMod.person(3), cwPostman = crowdMod.person(3), cwSister = crowdMod.person(3);
  const npcBoxes = (cw, g) => { const b = otherVehicleBoxes(null); try { return b.concat(crowdMod.personBoxes(cw, g.position.x, g.position.z)); } catch (e) { return b; } };
  const maaWalk = createWaypointLoop(maaNpc, [
    { x: MAA_POSITION.x, z: MAA_POSITION.z },
    { ...houseAt(-3, 5) }, // square-frame offset from her spot, turned with the house
  ], { speed: 0.63, getExtraBoxes: () => npcBoxes(cwMaa, maaNpc) }); // 21 Nov: her graceful walk's natural pace (straightened walk, shorter steps)
  const halwaiStir = createStirLoop(halwaiNpc.userData.mesh);

  const childNpc = createNPC(0x6d8a9c, { ...houseAt(0, 9) }, 0, 'npc_child');
  scene.add(childNpc);
  const childWalk = createWaypointLoop(
    childNpc,
    spot('child_walk', [ // S7 WIRING (missions): the approved map's roads under ?layout=new
      { ...houseAt(0, 9) },
      { x: HOUSE_CENTER.x - 20, z: 55.3 },
      { x: HOUSE_CENTER.x - 40, z: 55.3 }, // south of the house compound and the kirana goods yard, north of the map's South houses (z 57+)
      { x: HOUSE_CENTER.x - 46.6, z: 68.5 }, // probed 9 Nov: a prop box at (605-607, 71-73) sits on the straight leg; one waypoint west of it clears both halves
      { x: HOUSE_CENTER.x - 50.9, z: 77 }, // probed 9 Nov: the straight leg south ran through a lamp (box 602-604, 78-79.1) and slid 6 m short; pass west of it
      { x: HOUSE_CENTER.x - 52, z: SCHOOL_CENTER.z - 18 }, // down the open gap east of the South houses' west group (map x 10), then west under them
      { x: ANCHORS.anganwadi.x + 6.1, z: ANCHORS.anganwadi.z + -9.7 }, // out and home by the corridor between the South houses' row and the turned anganwadi playground (probed collider gaps, 2 Nov)
      { x: ANCHORS.anganwadi.x + -1.9, z: ANCHORS.anganwadi.z + -8.7 },
      { x: ANCHORS.anganwadi.x + -7.4, z: ANCHORS.anganwadi.z + -6.5 },
      { x: ANCHORS.anganwadi.x + -11.9, z: ANCHORS.anganwadi.z + -5.6 },
      schoolPt(0, -18),
      schoolPt(0, -14), // in line with the (turned) yard gate, so the legs in and out pass through it
      schoolPt(0, -10),
      schoolPt(0, -14),
      schoolPt(0, -18), // and home by the same detour, so the long return leg does not cut through the anganwadi
      { x: ANCHORS.anganwadi.x + -11.9, z: ANCHORS.anganwadi.z + -5.6 },
      { x: ANCHORS.anganwadi.x + -7.4, z: ANCHORS.anganwadi.z + -6.5 },
      { x: ANCHORS.anganwadi.x + -1.9, z: ANCHORS.anganwadi.z + -8.7 },
      { x: ANCHORS.anganwadi.x + 6.1, z: ANCHORS.anganwadi.z + -9.7 },
      { x: HOUSE_CENTER.x - 52, z: SCHOOL_CENTER.z - 18 },
      { x: HOUSE_CENTER.x - 47, z: 55.3 },
      { x: HOUSE_CENTER.x - 40, z: 55.3 },
      { x: HOUSE_CENTER.x - 20, z: 55.3 },
    ]),
    { speed: 1.6, pauseSeconds: 3, getExtraBoxes: () => npcBoxes(cwChild, childNpc) }
  );

  // Optional interaction props (item 5) — not part of the errand.
  const bellProp = createBellProp(BELL_POSITION);
  scene.add(bellProp);

  // reference-from-unity/MAP.md: "Flagpole flying the Indian national flag, at the
  // main chowk near the school/panchayat cluster... scenery only... no gameplay
  // attached." Open yard ground, south-central (clear of both classroom blocks and
  // the bell at SCHOOL_CENTER.x-5,110 — src/village.js's school_compound yard
  // spans x:[-65,-35] z:[94,118]).
  // one flag only, her order 4 Dec (school flagpole removed; the flag island at the square keeps the village's one flag)
  scene.add(createZeroMilestone());


  // Second errand (task 4) — the teacher (a fixed interaction point, like maaNpc/
  // halwaiNpc above) and the sister (starts stationary at the school; once collected
  // via the bell or the teacher, createFollowRoutine below walks her toward whichever
  // of the player/mounted vehicle is "them" right now, stopping 2m short, pushed back
  // out of walls the same way the player is — see src/npcRoutines.js).
  const teacherNpc = createNPC(0x5a4a6e, TEACHER_POSITION, Math.PI, 'npc_teacher');
  scene.add(teacherNpc);
  const sisterNpc = createNPC(0xc98ea0, SISTER_SCHOOL_POSITION, 0, 'npc_sister');
  scene.add(sisterNpc);
  let sisterFollowing = false;
  // Side job 9 (ration run): Maa walks with the player instead of her usual loop while this flag is set (src/jobs/ration.js).
  let maaFollowing = false;
  const maaFollow = createFollowRoutine(maaNpc, () => (mountedVehicle ? mountedVehicle.group.position : player.position), { stopDistance: 2.4, speed: 0.85, getExtraBoxes: () => npcBoxes(cwMaa, maaNpc), buildings: BUILDING_ROUTES }); // 21 Nov: her graceful walk (natural 0.63 m/s) stays within 1.35x
  const sisterFollow = createFollowRoutine(sisterNpc, () => (mountedVehicle ? mountedVehicle.group.position : player.position), { stopDistance: 2, getExtraBoxes: () => npcBoxes(cwSister, sisterNpc), buildings: BUILDING_ROUTES });

  // M4 (docs/STORY.md) — the postman, cycling the same proven-clear hero-zone lane
  // corridor the child already walks (HOUSE_CENTER's courtyard out to the point just
  // west of the halwai's footprint — see childWalk's own doc comment above for why
  // that particular midpoint is safe). A real code-built character (src/characters.js)
  // on foot, not an actual rigged bicycle — the "cycle round" is flavour text, not a
  // new vehicle-NPC rendering system.
  const postmanBuilt = buildCharacterNpc('postman', { ...houseAt(0, 9) }, 0, 'npc_postman');
  const postmanNpc = postmanBuilt.root;
  scene.add(postmanNpc);
  const postmanAnim = { root: postmanNpc, animate: postmanBuilt.animate, prev: postmanNpc.position.clone() };
  const postmanWalk = createWaypointLoop(
    postmanNpc,
    spot('postman_walk', [ // S7 WIRING (missions): along the house front under ?layout=new (the old 2nd stop is on the ring road)
      { ...houseAt(0, 9) },
      { ...houseAt(-6, 13) },
    ]),
    { speed: 1.8, pauseSeconds: 2, getExtraBoxes: () => npcBoxes(cwPostman, postmanNpc) } // 21 Nov: always in a hurry
  );
  linkPostmanPosition(postmanNpc.position);
  let postmanRound = null; // where he left his round, while the paper round holds him at the dak ghar

  // M6 (docs/STORY.md) — the monkey. Spawns out of the way (near the darzi, where
  // M5/M6 actually happen) and stays invisible/inert until the snatch trigger below
  // moves and shows it right next to the player. Its chase route stays on the
  // bazaar's own front lane (BAZAAR_FRONT_Z - 1.5) and the open chowk plaza east of
  // it — both already proven clear (every bazaar shop counter interaction sits on
  // that same line; the chowk is explicitly open ground, src/bazaar.js).
  // docs/FINISH_LINE.md Animals line — a real monkey shape (src/animals.js), not a
  // tinted/scaled humanoid capsule. Built at its own correct real-world size, so no
  // external scale hack is needed.
  const monkeyNpc = createMonkeyNPC(bazaarXZ(bazaarUnitCx(3), BAZAAR_FRONT_Z - 1.5), 0, 'npc_monkey');
  monkeyNpc.visible = false;
  scene.add(monkeyNpc);
  linkMonkeyPosition(monkeyNpc.position);
  let monkeyChaseUpdate = null;

  // The chase route as data so the build-time path check (validator check 9) sees it
  // too: registered once at setup with a placeholder start, created for real on the snatch.
  function monkeyChaseWaypoints(startX, startZ) {
    const roofY = BAZAAR_UNITS[3].wallHeight + 0.12;
    const roofY5 = BAZAAR_UNITS[5].wallHeight + 0.12; // unit 5's own slab is 0.35 m lower; the old shared height left the monkey hovering
    return [
      { x: startX, z: startZ, y: 0 },
      { ...bazaarXZ(bazaarUnitCx(3), BAZAAR_ROW_CZ), y: roofY }, // up onto the darzi's own roof
      { ...bazaarXZ(bazaarUnitCx(5), BAZAAR_ROW_CZ), y: roofY5 }, // across the rooftops, east
      { ...bazaarXZ(bazaarUnitCx(6), BAZAAR_FRONT_Z - 8), y: 0 }, // back down to the lane (6 m out: the cloth shop of the final map stands closer)
      { ...bazaarXZ(BAZAAR_EAST_X + 3, BAZAAR_FRONT_Z - 8), y: 0 },
    ];
  }
  NPC_ROUTES.push({ kind: 'run', name: 'npc_monkey_chase', waypoints: monkeyChaseWaypoints(bazaarXZ(bazaarUnitCx(3), BAZAAR_FRONT_Z - 3).x, bazaarXZ(bazaarUnitCx(3), BAZAAR_FRONT_Z - 3).z), radius: 0.3 });

  function startMonkeyChase() {
    monkeyNpc.position.set(player.position.x, 0, player.position.z);
    monkeyNpc.visible = true;
    // docs/STORY.md M6: "scampers off across rooftops and lanes... follow through
    // 2-3 waypoints (rooftop, lane, back down)". Unit 3 is the darzi (tailor) — the
    // same unit M5/M6 already happen at — so the climb starts right at the scene of
    // the snatch: up onto that unit's own real roof slab (src/bazaar.js's
    // wallHeight + the 0.12m slab thickness), east along the roofline, back down to
    // the front lane, then on to the existing chowk recovery point.
    monkeyChaseUpdate = createWaypointRun(
      monkeyNpc,
      monkeyChaseWaypoints(player.position.x, player.position.z),
      { speed: 2.4, pauseSeconds: 0.4, getExtraBoxes: () => otherVehicleBoxes(null) }
    );
    quest.step = QUEST_STEPS.KURTA_STOLEN;
    updateObjective();
    dialogue.say([{ hi: 'बंदर कुर्ता लेकर भाग गया!', en: 'A monkey snatched the kurta!' }]);
  }

  // M8 — the roof ending (docs/STORY.md). Registered at the stairs' own landing
  // (HOUSE_STAIRS.x, not the roof footprint's geometric centre): collision in this
  // game is 2D (x/z only, no height-awareness — confirmed by grep, and the same
  // reason the roof parapet has no railing collision, CLAUDE.md/parked.md's own
  // documented, accepted limitation), so the house's real west wall still blocks
  // horizontal movement onto the rest of the roof slab even once elevated — the
  // landing directly above the stairs is the only part of "the roof" actually
  // walkable right now. Unreachable on foot at ground level at this x/z (solid
  // wall/stair structure there), so only ever in range once the player has
  // actually climbed the real stairs.
  { const rp = houseXZ(HOUSE_STAIRS.x, (HOUSE_STAIRS.zStart + HOUSE_STAIRS.zEnd) / 2); registerRoofEnding(new THREE.Vector3(rp.x, 0, rp.z)); } // the stairs turn with the house

  // Waypoint (item 4) — repositioned each frame to the current objective's target.
  const waypointGlow = createWaypointGlow();
  scene.add(waypointGlow);
  const waypointArrowEl = document.getElementById('waypoint-arrow');
  const waypointArrowShapeEl = document.getElementById('waypoint-arrow-shape');

  // Bugfix 4/4 — procedural trees (src/trees.js) removed entirely. The brief called
  // for replacing them with real CC0/CC BY models; after an exhaustive search (see
  // docs/parked.md for the full list of what was checked and why each candidate was
  // rejected) no suitable model could actually be obtained, so per the brief's own
  // fallback ("remove trees from the scene entirely rather than shipping ones that
  // look wrong") the whole feature is gone rather than kept in its rejected state.

  // Dust motes (task queue item 6) — one Points draw call, confined to outdoor
  // "zones" (lane, track loop, field, open courtyards) so interiors stay dust-free
  // without a runtime indoor/outdoor check. See src/dust.js for the shape/PRNG detail.
  const dust = buildDust([
    { a: HOUSE_CENTER, b: HALWAI_CENTER, halfWidth: 4, count: 70 },
    { a: HALWAI_CENTER, b: SCHOOL_CENTER, halfWidth: 4, count: 70 },
    ...TRACK_CORNERS.map((corner, i) => ({ a: corner, b: TRACK_CORNERS[(i + 1) % TRACK_CORNERS.length], halfWidth: 3.5, count: 45 })),
    { cx: FIELD_CENTER.x, cz: FIELD_CENTER.z, halfW: FIELD_SIZE.x / 2 - 5, halfD: FIELD_SIZE.z / 2 - 5, count: 110, maxY: 1.1 },
    { cx: houseAt(0, 6).x, cz: houseAt(0, 6).z, halfW: 3.2, halfD: 2.3, count: 18 }, // house courtyard, open to sky
    { cx: halwaiXZ(HALWAI_CENTER.x + 2, HALWAI_CENTER.z + 3).x, cz: halwaiXZ(HALWAI_CENTER.x + 2, HALWAI_CENTER.z + 3).z, halfW: 3, halfD: 3, count: 18 }, // halwai's open frontage, not its own footprint
  ]);
  scene.add(dust.points);
  createCyclistEvents(scene, { getPlayer: () => player, isOnCycle: () => onCycle }); // speed-breaker jolt, dog that follows (src/cyclistEvents.js)
  createCyclistEvents2(scene, { getPlayer: () => player, isOnCycle: () => onCycle }); // tractor overtakes, kid runs alongside, kite fight (src/cyclistEvents2.js)
  createAfternoonMood(scene); // kites, crows and heat haze (src/afternoonMood.js)

  // Bugfix 3/4 — contact shadows: a cheap, omnidirectional "touching the ground" cue
  // under every building/prop (static) and vehicle (updated each frame below), on top
  // of the sun's own real shadow. See src/contactShadows.js's doc comment for the full
  // diagnosis of why the real shadow alone wasn't enough at a low, close camera angle.
  // Background houses aren't included (distant scenery, not something the player gets
  // close/low to — see docs/parked.md).
  const HALWAI_FOOTPRINT = { w: 4.5, d: 5.5 }; // src/village.js buildHalwai's own dimensions
  const contactShadows = buildContactShadows(
    [
      { ...houseXZ(HOUSE_BLOCK.cx, HOUSE_BLOCK.cz), radiusX: HOUSE_BLOCK.w / 2 + 0.8, radiusZ: HOUSE_BLOCK.d / 2 + 0.8 }, // turned 5 deg: ellipse grown to cover it
      { x: HALWAI_CENTER.x, z: HALWAI_CENTER.z, radiusX: HALWAI_FOOTPRINT.d / 2 + 0.4, radiusZ: HALWAI_FOOTPRINT.d / 2 + 0.4 }, // turned 95 deg: near-circular
      { ...schoolPt(0, +9), radiusX: 12.4, radiusZ: 3.4 }, // school back block
      { ...schoolPt(+12, 0), radiusX: 3.4, radiusZ: 9.4 }, // school east wing
      { ...schoolPt(SCHOOL_ROOM.cx - SCHOOL_CENTER.x, SCHOOL_ROOM.cz - SCHOOL_CENTER.z), radiusX: SCHOOL_ROOM.w / 2 + 0.4, radiusZ: SCHOOL_ROOM.d / 2 + 0.4 }, // school west wing (classroom)
      { x: TEA_SHOP_POS.x, z: TEA_SHOP_POS.z, radiusX: TEA_DIMS.w / 2 + 0.4, radiusZ: TEA_DIMS.d / 2 + 0.4 },
      { x: STORE_POS.x, z: STORE_POS.z, radiusX: STORE_DIMS.w / 2 + 0.4, radiusZ: STORE_DIMS.d / 2 + 0.4 },
      { x: BELL_POSITION.x, z: BELL_POSITION.z, radiusX: 0.6, radiusZ: 0.6 },
      // Item 2/6 (temple + flower stall) — one shadow for the whole raised plinth
      // (shrine + porch sit on it), one for the peepal chabutra, one for the stall.
      { ...templeXZ(TEMPLE_POS.x, TEMPLE_POS.z), radiusX: TEMPLE_PLINTH.w / 2 + 0.4, radiusZ: TEMPLE_PLINTH.d / 2 + 0.4 },
      { ...templeXZ(PEEPAL_PLATFORM_POS.x, PEEPAL_PLATFORM_POS.z), radiusX: PEEPAL_PLATFORM_RADIUS + 0.3, radiusZ: PEEPAL_PLATFORM_RADIUS + 0.3 },
      { x: FLOWER_STALL_POS.x, z: FLOWER_STALL_POS.z, radiusX: 1.5, radiusZ: 1.3 },
    ],
    4 // dynamic slots: bike, tractor, cart, trolley — set each frame below
  );
  scene.add(contactShadows.mesh);
  // The trolley spawns already attached to the tractor (src/vehicles.js
  // spawnVehicles()) — grab a stable reference here, before any player detach action
  // can null out tractorForShadows.trolley, so the shadow always has a live vehicle to
  // read .group.position from regardless of attach state.
  const tractorForShadows = vehicles.find((v) => v.preset.kind === 'tractor');
  const trolleyForShadows = tractorForShadows.trolley;

  const camRig = new ThirdPersonCamera(camera, player); camRig._raycaster.layers.enable(1); // meshes drawn through src/placeBatch.js sit on its hidden layer 1 but stay camera obstacles
  camRig.yaw = (() => { const y = parseFloat(new URLSearchParams(window.location.search).get('yaw')); return Number.isFinite(y) ? y : OPENING_YAW; })(); // ?yaw= (radians) with ?at= aims a review link at the thing (8 Dec)
  if (new URLSearchParams(window.location.search).has('flowers')) import('./flowerPicker.js').then((m) => m.showFlowerPicker()); // 8 Dec: her A/B/C flower review link // see OPENING_SPAWN above — the camera's default yaw (Math.PI in the constructor) is what pointed the opening frame at the house's blind wall
  // Buildings the camera should never clip through (item 1) — raycast against the
  // actual visual meshes (walls, roofs, pilasters), not the simplified collision
  // boxes below, since those also occlude the camera even where they don't block
  // movement (e.g. a roof overhang).
  const distGated = []; // merged shop-stock cells hidden beyond their gate range (triangle budget)
  const cameraObstacles = [heroZoneGroup, shopsGroup, bazaarGroup, templeGroup]; // backgroundHousesGroup pushed in once it streams in — see loadDeferredContent()
  camRig.setObstacles(cameraObstacles, player);
  camRig.update();

  const input = new InputController(canvas);

  let composer = createComposer(renderer, scene, camera, { enableBloom, enableGrain });
  // Heat shimmer on the far ground (src/afternoonMood.js): merged into the one EffectPass, 0 draw calls; off on touch, fades at dusk/night.
  const shimmerStrength = () => (1 - night.mix) * (1 - Math.max(0, Math.min(1, (dayProgressForQuestStep(quest.step) - 0.6) / 0.3)));
  if (!touch) addHeatShimmer(composer, camera, shimmerStrength);

  const fps = setupFpsCounter();
  const dbg = setupDebug(renderer, scene); // ?debug=1 panel and ?off=shadows,post,crops,npcs,traffic,vegetation (src/debugPanel.js)

  // HDRI lighting (IBL) loads async, AFTER Play unlocks (see slotLoads below): the PMREM bake is a single long
  // main-thread task (4 s on the software-GL load test) and the HDR download shares the opening bandwidth, and
  // the title screen needs neither. Measured: Play ready 10.4 s -> 6.6 s at CPU x1 with the HDR out of the way.

  // Asset slots (queue item 1) — every registration below just reads each object's
  // already-public handles (vehicle.group/.bodyPivot/.wheels/etc, all exposed since
  // items 1-3 of the earlier queue); src/vehicles.js itself is untouched, per this
  // queue's "do not rebuild vehicle geometry" instruction. Fire-and-forget, same
  // reasoning as loadEnvironment above — a slow/missing model never blocks startup.
  // See src/assetSlots.js and docs/asset-slots.md.
  const assetSlots = createAssetSlotRegistry();
  playerCycle.attachRider(assetSlots, { x: OPENING_SPAWN.x, z: OPENING_SPAWN.z }, getCharacter()); // 7 Dec: every player's rider (a new player's default) bakes inside the one loading screen, not behind the chooser. 3 Dec seated rider, never the capsule. 4 Dec: a returning player's chosen rider downloads with the start area; a new player picks first (setupStartOverlay onChoose), and only that rider is ever loaded
  { const sg = loadSavedGame(), pts = [{ x: OPENING_SPAWN.x, z: OPENING_SPAWN.z }]; if (sg && sg.player && Number.isFinite(sg.player.x) && Number.isFinite(sg.player.z)) pts.push({ x: sg.player.x, z: sg.player.z }); setPlantGate(pts, GATE_RADIUS, farGo); } // plant models with no copy inside the start area load after Play (src/realPlants.js)
  assetSlots.holdFar({ x: OPENING_SPAWN.x, z: OPENING_SPAWN.z, radius: GATE_RADIUS, open: farSlotsGo }); // zone builds must not pull far models before Play either
  {
    const tractor = vehicles.find((v) => v.preset.kind === 'tractor');
    const cart = vehicles.find((v) => v.preset.kind === 'cart');
    const bike = vehicles.find((v) => v.preset.kind === 'bike');
    const trolley = tractor.trolley;

    assetSlots.register('tractor', {
      dimensions: tractor.preset.body,
      hide: [tractor.bodyPivot, ...tractor.rearWheels, ...tractor.frontWheels],
      placements: [{ container: tractor.group, position: new THREE.Vector3(0, 0, 0), rotationY: 0 }],
    });
    assetSlots.register('trolley', {
      dimensions: { w: 2.0, h: 1.5, d: 3.5 }, // src/vehicles.js TR.bedW/bedLen + wallH+floorY
      hide: trolley.group.children.filter((c) => !trolley.wheels.includes(c)),
      placements: [{ container: trolley.group, position: new THREE.Vector3(0, 0, 0), rotationY: 0 }],
    });
    assetSlots.register('cart', {
      dimensions: cart.preset.body,
      hide: [cart.bodyPivot, ...cart.wheels],
      placements: [{ container: cart.group, position: new THREE.Vector3(0, 0, 0), rotationY: 0 }],
    });
    {
      // Both bullocks share one model — src/vehicles.js merges their static (non-leg)
      // geometry into one draw call (task 2 of the earlier queue), so the "everything
      // but bodyPivot/wheels" trick used above finds that merged mesh here too.
      const knownCartChildren = [cart.bodyPivot, ...cart.wheels];
      const bullocksStaticGroup = cart.group.children.find((c) => !knownCartChildren.includes(c));
      const bullockOffsets = [-0.42, 0.42]; // src/vehicles.js buildCartGroup's `side * 0.42`
      assetSlots.register('bullock', {
        dimensions: { w: 0.6, h: 1.6, d: 2.2 }, // body + head/neck + legs, src/vehicles.js BULLOCK_* consts
        hide: [bullocksStaticGroup, cart.legMesh],
        placements: bullockOffsets.map((x) => ({ container: cart.group, position: new THREE.Vector3(x, 0, 0), rotationY: 0 })),
      });
    }
    assetSlots.register('bike', {
      dimensions: bike.preset.body,
      hide: [bike.bodyPivot, bike.frontWheel, bike.rearWheel],
      placements: [{ container: bike.group, position: new THREE.Vector3(0, 0, 0), rotationY: 0 }],
    });
  }
  {
    const halwaiShopGroup = heroZoneGroup.children.find((c) => c.name === 'halwai_shop');
    // Blender halwai rebuild (2026-10-21, docs/halwai-checklist.md) — exact slot at HALWAI_CENTER; the
    // old code-built walls/roof/platform/cabinet/chairs are the (hidden) collision backing.
    assetSlots.register('halwai_compound', {
      exact: true,
      hide: [halwaiShopGroup],
      placements: [{ container: scene, position: new THREE.Vector3(HALWAI_CENTER.x, 0, HALWAI_CENTER.z), rotationY: HALWAI_YAW }],
    });
  }
  {
    // Blender house rebuild (2026-10-21, docs/house-checklist.md) — the whole visible house
    // compound (two-storey shell, balcony, roof terrace, courtyard floor + rangoli, gate,
    // shed, jhoola, planter...) comes from tools/blender/build_house.py's house_compound.glb,
    // authored in world offsets from HOUSE_CENTER and placed EXACTLY (no fit-scaling).
    // src/village.js keeps the old walls/roof/floor/yard solids as invisible, locally-merged
    // 'house_shell_old' / 'house_yard_old' groups so collision + the world validator stay exact.
    const hideOld = ['house_shell_old', 'house_yard_old', 'school_old', 'tea_old', 'store_old', 'bazaar_row_old', 'bazaar_shopfronts', 'bazaar_interiors', 'tea_stall_chowk', 'chowk_plaza', 'temple_old', 'flower_stall', 'new_shops_old', 'bg_houses_old'].map((n) => scene.getObjectByName(n)).filter(Boolean);
    assetSlots.register('house_compound', {
      exact: true,
      maskMaterials: ['hb_rangoli'],
      noShadowMaterials: ['hb_floor', 'hb_rangoli'],
      hide: hideOld,
      placements: [{ container: scene, position: new THREE.Vector3(HOUSE_CENTER.x, 0, HOUSE_CENTER.z), rotationY: HOUSE_YAW }],
    });
  }
  {
    // Blender bazaar row (2026-10-21, docs/bazaar-row-checklist.md): exact slot at the row centre (-82, 15);
    // the code row/shopfronts/interiors are the hidden collision backing.
    const bazaarOld = ['bazaar_row_old', 'bazaar_shopfronts', 'bazaar_interiors', 'tea_stall_chowk', 'chowk_plaza', 'temple_old', 'flower_stall', 'new_shops_old', 'bg_houses_old'].map((n) => scene.getObjectByName(n)).filter(Boolean);
    assetSlots.register('bazaar_row', {
      exact: true,
      hide: bazaarOld,
      placements: [{ container: scene, position: new THREE.Vector3(pt('bazaar').x, 0, pt('bazaar').z), rotationY: BAZAAR_YAW }],
    });
  }
  {
    // Blender chowk (2026-10-21, docs/chowk-checklist.md): the second tea stall (exact slot at CHOWK_TEA_POS, same
    // rotation as its code group) and the plaza dressing (exact slot at CHOWK_CENTER); code versions stay hidden.
    const chowkTeaOld = scene.getObjectByName('tea_stall_chowk');
    const chowkPlazaOld = scene.getObjectByName('chowk_plaza');
    if (!isNewLayout()) assetSlots.register('tea_stall_chowk', { // S7 WIRING (layout): not built under ?layout=new
      exact: true,
      hide: chowkTeaOld ? [chowkTeaOld] : [],
      placements: [{ container: scene, position: new THREE.Vector3(CHOWK_TEA_POS.x, 0, CHOWK_TEA_POS.z), rotationY: CHOWK_TEA_ROT }],
    });
    assetSlots.register('chowk_plaza', {
      exact: true,
      hide: chowkPlazaOld ? [chowkPlazaOld] : [],
      placements: [{ container: scene, position: new THREE.Vector3(CHOWK_PLAZA.x, 0, CHOWK_PLAZA.z), rotationY: -CHOWK_TURN_DEG * Math.PI / 180 }],
    });
  }
  {
    // Blender temple + flower stall (2026-10-21, docs/temple-checklist.md): exact slots at TEMPLE_POS / FLOWER_STALL_POS.
    const templeOld = scene.getObjectByName('temple_old');
    const flowerOld = scene.getObjectByName('flower_stall');
    assetSlots.register('temple', {
      exact: true,
      hide: templeOld ? [templeOld] : [],
      placements: [{ container: scene, position: new THREE.Vector3(TEMPLE_POS.x, 0, TEMPLE_POS.z), rotationY: TEMPLE_YAW }],
    });
    assetSlots.register('flower_stall', {
      exact: true,
      hide: flowerOld ? [flowerOld] : [],
      placements: [{ container: scene, position: new THREE.Vector3(FLOWER_STALL_POS.x, 0, FLOWER_STALL_POS.z), rotationY: 0 }],
    });
  }
  // Petrol pump and dharam kanta: only the map-placed v2 models (stagedPlaces.js) exist; the old exact slots were duplicates (3 Nov).
  {
    const teaOldGroup = scene.getObjectByName('tea_old');
    const storeOldGroup = scene.getObjectByName('store_old');
    assetSlots.register('tea_stall', {
      exact: true,
      hide: teaOldGroup ? [teaOldGroup] : [],
      placements: [{ container: scene, position: new THREE.Vector3(TEA_SHOP_POS.x, 0, TEA_SHOP_POS.z), rotationY: TEA_SHOP_ROT }],
    });
    assetSlots.register('general_store', {
      exact: true,
      hide: storeOldGroup ? [storeOldGroup] : [],
      placements: [{ container: scene, position: new THREE.Vector3(STORE_POS.x, 0, STORE_POS.z), rotationY: STORE_ROT }],
    });
  }
  {
    // Blender school rebuild (2026-10-21, docs/school-checklist.md) — exact slot at SCHOOL_CENTER, the
    // old walls/roofs/yard/pillar+wall solids are the hidden 'school_old' group (src/village.js).
    const schoolOld = scene.getObjectByName('school_old');
    assetSlots.register('school_compound', {
      exact: true,
      noShadowMaterials: ['hb_decal'],
      hide: schoolOld ? [schoolOld] : [],
      placements: [{ container: scene, position: new THREE.Vector3(SCHOOL_CENTER.x, 0, SCHOOL_CENTER.z), rotationY: SCHOOL_YAW }],
    });
  }
  const PERSON_DIMENSIONS = { w: PLAYER_RADIUS * 2, h: PLAYER_HEIGHT, d: PLAYER_RADIUS * 2 };
  // ?play=didi — character review: walk around the village AS Parlour Didi (Tripo Smart Mesh v2,
  // not rigged yet, so she glides in her A-pose). Her A-pose arms make her wide, so the fit box is
  // widened; height 1.70 m (5'7", CHARACTER_BIBLE). Checked live: no turn needed, she already faces the walking direction.
  const PLAY_AS = new URLSearchParams(window.location.search).get('play');
  // 17 Nov: realistic Tripo cast. ?play=maa / ?play=pitaji etc. walk the village as that character for review.
  // Heights from reference-from-unity/CHARACTER_BIBLE.md; w/d are wide so the A-pose arms never shrink them.
  const PLAY_FILES = { didi: ['parlour_didi', 1.7], sister: ['sister', 1.47], maa: ['maa', 1.65], pitaji: ['pitaji', 1.85], dada: ['dada', 1.73], dadi: ['dadi', 1.57], brother: ['brother', 1.12], sarpanch: ['sarpanch', 1.73], postman: ['postman', 1.88], teacher: ['teacher', 1.68] };
  if (PLAY_FILES[PLAY_AS]) {
    assetSlots.register('player', {
      file: PLAY_FILES[PLAY_AS][0],
      dimensions: { w: 2.4, h: PLAY_FILES[PLAY_AS][1], d: 2.4 }, // wide: height alone sets the scale (Sarpanch is 1.45 m deep)
      hide: [player.children[0]],
      placements: [{ container: player, position: new THREE.Vector3(0, 0, 0), rotationY: 0 }],
    });
  } else {
  assetSlots.register('player', {
    dimensions: PERSON_DIMENSIONS,
    hide: [player.children[0]], // the capsule mesh — keep the group itself (camera rig target, position driver)
    placements: [{ container: player, position: new THREE.Vector3(0, 0, 0), rotationY: 0 }],
  });
  }
  // S7 WIRING (characters): tiers for every rigged character (?charlod=0 turns them off); characters download only after Play, nearest first
  setSwapCamera(camera);
  initCharacterLOD({ camera, assetSlots });
  // ?compare=tvuncle: review-only side by side TV Uncle HD / Smart Mesh on the highway with a clip button bar (src/compareScene.js); player on foot; never loads otherwise
  let peopleUpdate = null; // 3 Dec: ?people=1 = review-only page of every person in the game (src/peopleGallery.js); dynamic import behind the flag, never loads otherwise; its update draws its own scene and the tick returns after it
  if (new URLSearchParams(window.location.search).get('models') === '1') import('./modelGallery.js').then(async (m) => { peopleUpdate = await m.setupModelGallery({ camera, renderer }); }); // 4 Dec: ?models=1 = review page of EVERY model file (src/modelGallery.js), same hand-over as ?people=1, dynamic import, never loads otherwise
  if (new URLSearchParams(window.location.search).get('people') === '1') import('./peopleGallery.js').then((m) => { peopleUpdate = m.setupPeopleGallery({ scene, camera, renderer }); });
  let compareUpdate = null;
  if (new URLSearchParams(window.location.search).get('compare') === 'tvuncle') import('./compareScene.js').then((m) => { compareUpdate = m.setupCompare({ scene, camera, camRig, player, renderer, assetSlots, groundAt: (x, z, y) => Math.max(groundHeightAt(x, z, y), moverSurfaceAt(scene, x, z, y || 0, 0.25)) }); });
  // ?gather=1: the realistic cast together at the square (src/gatherScene.js)
  const gatherUpdate = new URLSearchParams(window.location.search).get('gather') ? setupGather({ scene, assetSlots, groundAt: (x, z, y) => Math.max(groundHeightAt(x, z, y), moverSurfaceAt(scene, x, z, y || 0, 0.25)), /* 21 Nov: stand ON the road and lane strips (they sit 3-4 cm above the ground plane; feet sank into them) */ getCenter: () => { const m = scene.getObjectByName('zero_milestone'); return m ? m.getWorldPosition(new THREE.Vector3()) : player.position.clone(); } }) : null;
  for (const [name, npc, dims] of [
    ['maa', maaNpc, { w: 1.4, h: 1.65, d: 1.4 }],
    ['halwai', halwaiNpc],
    ['dada', dadaNpc, { w: 1.4, h: 1.73, d: 1.4 }],
    ['postman', postmanNpc, { w: 1.4, h: 1.88, d: 1.4 }],
    ['teacher', teacherNpc, { w: 1.4, h: 1.68, d: 1.4 }],
    ['sister', sisterNpc, { w: 1.4, h: 1.47, d: 1.4 }],
    ['pitaji', pitajiNpc, { w: 1.4, h: 1.85, d: 1.4 }],
    ['dadi', dadiNpc, { w: 1.4, h: 1.57, d: 1.4 }],
    ['monkey', monkeyNpc, { w: 0.35, h: 0.6, d: 0.35 }],
  ]) {
    assetSlots.register(name, {
      dimensions: dims || PERSON_DIMENSIONS,
      hide: [npc.userData.mesh],
      placements: [{ container: npc, position: new THREE.Vector3(0, 0, 0), rotationY: 0 }],
    });
  }
  {
    let n = 0;
    registerCharacterSlot = (key, root) => {
      const name = `${key}#${++n}`;
      assetSlots.register(name, {
        file: key,
        dimensions: CHARACTER_SLOT_DIMS[key],
        hide: [root.userData.mesh],
        placements: [{ container: root, position: new THREE.Vector3(0, 0, 0), rotationY: 0 }],
      });
      assetSlots.resolveOne(name).catch(() => {});
    };
  }
  // charpai/hand_pump (queue item 3 builds these — see src/village.js
  // buildHouseInteriorProps, which keeps each in its own small Group for exactly
  // this reason: independently hideable once a real model exists).
  // tiny props: no shadow pass (each cast mesh costs a second draw call, the bazaar view sits at the 150 ceiling)
  for (const grp of [houseCharpaiGroup, houseHandPumpGroup]) grp.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  assetSlots.register('charpai', {
    dimensions: { w: 0.9, h: 0.5, d: 1.9 },
    hide: houseCharpaiGroup.children.slice(),
    placements: [{ container: houseCharpaiGroup, position: new THREE.Vector3(0, 0, 0), rotationY: 0 }],
  });
  assetSlots.register('hand_pump', {
    dimensions: { w: 0.5, h: 1.4, d: 0.5 },
    hide: houseHandPumpGroup.children.slice(),
    placements: [{ container: houseHandPumpGroup, position: new THREE.Vector3(0, 0, 0), rotationY: 0 }],
  });

  // TEMPORARY end-to-end test slot (queue item 1's required test) — named
  // "ceramic_pot" to match the model that already exists at
  // public/assets/models/ceramic_pot.glb (used elsewhere for the halwai's own pots,
  // loaded directly rather than through this system — unrelated, just the same
  // source file), so detection finds it immediately without adding a new file. A
  // bright, obviously-fake magenta box stands in for "the placeholder" here — proves
  // detect -> load -> scale -> ground -> place -> hide-the-placeholder end to end.
  // Safe to remove once a real slot needs testing instead; costs one draw call.
  // 2026-10-21: dev-mode only — in normal play this stray clay pot sat in the middle of the
  // rebuilt house courtyard (and cost 2 draw calls) for no gameplay reason.
  if (isDevMode()) {
    const testPotPlaceholder = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), new THREE.MeshStandardMaterial({ color: 0xff00ff }));
    { const tp = houseAt(3, 2); testPotPlaceholder.position.set(tp.x, 0.2, tp.z); }
    testPotPlaceholder.castShadow = true;
    scene.add(testPotPlaceholder);
    assetSlots.register('ceramic_pot', {
      dimensions: { w: 0.5, h: 0.6, d: 0.5 },
      hide: [testPotPlaceholder],
      placements: [{ container: scene, position: testPotPlaceholder.position.clone(), rotationY: 0 }],
    });
  }

  // TEMPORARY Tripo-day staging slots (October look-and-feel judgement task) — 6
  // brand-new test slots, none of which replace any real gameplay object (unlike
  // "tractor"/"halwai_kiosk"/etc above): a standalone lineup south of the chowk,
  // open ground verified clear of every real collider (tmp/verify-staging-
  // positions.mjs), purely so all 6 incoming Tripo models can be judged side by
  // side at real scale. Same pattern as the ceramic_pot test slot above — simple
  // code-built placeholder boxes (matte, correct documented size/facing — see
  // docs/asset-slots.md), each labelled with a floating text sprite so a
  // screenshot reads without guessing coordinates. Safe to remove once the real
  // decision is made and the actual slots (whatever they turn out to be named)
  // are wired at their real in-game positions instead.
  //
  // Bugfix (docs/FINISH_LINE.md's "no debug text/staging boxes visible in any
  // normal player view, dev only behind ?dev=1" — a real, previously-unmet
  // requirement found by reading this code, not a screenshot: no real .glb
  // exists yet for any of these 6 names, so every one of these judgement boxes
  // and their floating name-sprite labels was visible to every real player,
  // unconditionally, every session). Gated behind isDevMode() below — still
  // fully there for a real `?dev=1` side-by-side judgement session, never
  // shown otherwise.
  function makeTripoStagingSlots() {
    function makeLabelSprite(text) {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 64;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = 'rgba(0,0,0,0.75)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 28px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, canvas.width / 2, canvas.height / 2);
      const texture = new THREE.CanvasTexture(canvas);
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false }));
      sprite.scale.set(2, 0.5, 1);
      return sprite;
    }
    const TRIPO_STAGING_Z = 0;
    const TRIPO_STAGING_SLOTS = [
      { name: 'tripo_bush', x: -65, dims: { w: 1.0, h: 0.9, d: 1.0 }, color: 0x4a7c4a, rotationY: 0 },
      { name: 'tripo_tree_neem', x: -58, dims: { w: 3.0, h: 4.5, d: 3.0 }, color: 0x3f6b3f, rotationY: 0 },
      { name: 'tripo_tree_peepal', x: -51, dims: { w: 3.5, h: 5.5, d: 3.5 }, color: 0x356135, rotationY: 0 },
      { name: 'tripo_mother', x: -44, dims: { w: 0.66, h: 1.65, d: 0.66 }, color: 0xc98ea0, rotationY: 0 }, // faces -Z, engine's person-forward convention
      { name: 'tripo_tractor', x: -37, dims: { w: 1.9, h: 2.6, d: 3.5 }, color: 0xb23a2e, rotationY: 0 }, // faces -Z, nose forward (src/vehicles.js noseZ=-1.75)
      // rotationY=0, open face -Z — same universal front convention as every other
      // staging slot here (NOT the real in-game halwai_kiosk slot's own -X/rotationY=PI/2
      // convention, which matches that building's own real, already-built geometry;
      // this standalone judgement box has no such constraint, so it keeps the simpler
      // convention rather than mixing two different axis-swap rules in one test lineup).
      { name: 'tripo_halwai_kiosk', x: -30, dims: { w: 5.5, h: 3.5, d: 4.5 }, color: 0xd8b36a, rotationY: 0 },
      // Added per the art director's Tripo-trees answer (2026-10-20, no Sketchfab
      // account — trees come from Tripo via these judgement slots instead): a 7th
      // slot for the mango tree (M7's baagh, src/baagh.js), sized to roughly match
      // src/trees.js's buildMangoTree() (~3.6-4.1m tall, rounder/lower canopy than
      // the neem/peepal above).
      { name: 'tripo_tree_mango', x: -23, dims: { w: 3.2, h: 4.2, d: 3.2 }, color: 0x4a7a3a, rotationY: 0 },
    ];
    for (const s of TRIPO_STAGING_SLOTS) {
      const placeholder = new THREE.Mesh(new THREE.BoxGeometry(s.dims.w, s.dims.h, s.dims.d), new THREE.MeshStandardMaterial({ color: s.color, roughness: 0.85 }));
      placeholder.position.set(s.x, s.dims.h / 2, TRIPO_STAGING_Z);
      placeholder.rotation.y = s.rotationY;
      // No shadow casting here deliberately (draw-call headroom pass, BACKLOG item 1):
      // this is a temporary side-by-side judgement lineup for comparing real Tripo
      // downloads against their placeholder, not real scenery — each shadow-casting
      // mesh costs a second (depth-only) draw call, and these 6 boxes don't need one.
      placeholder.castShadow = false;
      placeholder.receiveShadow = true;
      placeholder.name = `${s.name}_placeholder`;
      const label = makeLabelSprite(s.name);
      label.position.set(0, s.dims.h / 2 + 0.5, 0); // local to placeholder — box top + 0.5m
      placeholder.add(label);
      scene.add(placeholder);
      assetSlots.register(s.name, {
        dimensions: s.dims,
        hide: [placeholder],
        placements: [{ container: scene, position: new THREE.Vector3(s.x, 0, TRIPO_STAGING_Z), rotationY: s.rotationY }],
      });
    }
  }
  if (isDevMode()) makeTripoStagingSlots();

  // Play unlocks once the models around the opening spawn are in (first view never pops); the far ones keep
  // streaming behind the title screen and the first minute of play (tools/load-time-test.mjs holds the number).
  slotFiles = new Set(Array.from(assetSlots.slots.values()).map((s) => s.file || s.name));
  _lm.slotsStart = performance.now();
  const slotLoads = assetSlots.resolveAllNearFirst({ x: OPENING_SPAWN.x, z: OPENING_SPAWN.z, radius: GATE_RADIUS, farAfter: farSlotsGo }); // start area only (70 m): what is visible at the spawn plus the first seconds of travel; the rest streams after Play
  slotNear = slotLoads.near;
  window.__slotNearDbg = () => Array.from(assetSlots.slots.values()).map((s) => [s.file || s.name, Math.round(Math.min(...s.placements.map((p) => (p.container.isScene !== true ? -1 : Math.hypot(p.position.x - OPENING_SPAWN.x, p.position.z - OPENING_SPAWN.z)))))]); // D1 debug: [file, nearest m, -1 = not in scene root]
  slotLoads.near.then(() => {
    _lm.nearLoaded = performance.now();
    releaseModelLoads();
  });
  slotLoads.all.then((results) => {
    if (isDevMode()) console.log('[assetSlots] resolved:', results.map((r) => r.value || r.reason));
    // Draw-call budget: fold each CLUSTER of Blender buildings into one mesh per material (src/assetSlots.js
    // mergeSlotModels; exact because every Blender building shares the same CC0 sets with tints in vertex colours).
    // Clusters, not the whole village, so frustum culling still drops far clusters: `?nomerge=1` to compare.
    if (!new URLSearchParams(window.location.search).has('nomerge')) {
      // Tight clusters only: the sun's shadow pass draws a whole merged mesh whenever any part is inside the
      // +-60 m shadow box, so a mesh spanning half the village would double its full triangle count.
      assetSlots.mergeSlotModels(['house_compound', 'general_store'], 'blender_house_row', scene);
      assetSlots.mergeSlotModels(['halwai_compound', 'tea_stall', 'school_compound'], 'blender_halwai_row', scene);
      assetSlots.mergeSlotModels(['bazaar_row', 'tea_stall_chowk', 'chowk_plaza'], 'blender_bazaar', scene);
      assetSlots.mergeSlotModels(['temple', 'flower_stall'], 'blender_temple', scene); // temple + flower stall: one batched mesh per material instead of ~7 loose draws
    }
  });

  function onResize() {
    const preset = applyQuality(currentQuality, { renderer, sun, isTouch: touch }); // re-reads the pixel ratio cap; shadow map dispose here is a harmless no-op if size didn't change
    resizeRendererToDisplaySize(renderer, camera, preset.pixelRatioCap);
    resizeComposer(composer, window.innerWidth, window.innerHeight);
  }
  window.addEventListener('resize', onResize);
  // Web edition adaptive resolution (src/dynamicRes.js) changed the pixel ratio: resize the buffers only, no shadow map rebuild
  window.addEventListener('dopahar-res', () => { resizeRendererToDisplaySize(renderer, camera, touch); resizeComposer(composer, window.innerWidth, window.innerHeight); });
  onResize();

  /** Pause menu quality change (task 2) — applies instantly, no reload: pixel ratio
   * and the sun's shadow map/frustum change in place (applyQuality), but bloom/grain
   * live on the EffectComposer's single fixed EffectPass, which postprocessing has no
   * API to add/remove effects from in place — so this rebuilds the composer itself. */
  function setQuality(level) {
    currentQuality = level;
    saveQuality(level);
    const result = applyQuality(level, { renderer, sun, isTouch: touch });
    composer.dispose();
    composer = createComposer(renderer, scene, camera, { enableBloom: result.enableBloom, enableGrain: result.enableGrain });
    if (!touch) addHeatShimmer(composer, camera, shimmerStrength);
    resizeRendererToDisplaySize(renderer, camera, result.pixelRatioCap);
    resizeComposer(composer, window.innerWidth, window.innerHeight);
  }

  canvas.addEventListener('click', () => {
    if (!paused) input.requestPointerLock?.();
  });

  // Streamed in after the player starts (queue item 6) — see the comment where
  // heroZoneGroup/vehicles are built above.
  let deferredContentLoaded = false;
  let buildingFootprints = []; // tools/collider-audit.js / tools/trolley-drive-test.js — see loadDeferredContent()
  let preMergeColliderCount = 0; // item 1d — see loadDeferredContent()
  const ambientLife = createAmbientLife(abadiSmokeSources());
  scene.add(ambientLife.group);
  let bgHousesGroup = null; // src/scenery.js — abadi rows, distance-culled per area each frame
  let villageHouses = null; // src/villageHouses.js — house-kit houses, distance-culled per cluster
  let fieldCane = null;
  let fieldSarson = null;
  let zoneManager; // src/zoneManager.js — registered once field/background content exists, see loadDeferredContent()
  const setZoneManager = (zm) => { zoneManager = zm; };
  // The deferred assembly is a frameQueue job (src/frameQueue.js): each `yield` lets a frame through, so the ~1 s of building
  // after Play no longer lands as one long task (load-play, 9 Nov). ?nodefer runs it to the end synchronously, as before.
  // Order and content are unchanged; the zone manager is published only once every zone is registered.
  function loadDeferredContent() {
    if (deferredContentLoaded) return;
    deferredContentLoaded = true;
    // 26 Nov: runs at boot, behind the title, in ~10 ms turns (every `yield` is a slice point); the Play gate waits for it (track).
    if (new URLSearchParams(window.location.search).has('nodefer')) runFrameWorkNow(deferredSteps());
    else track(sliceGen(deferredSteps(), 10));
  }
  function* deferredSteps() {
    _lm.deferredStart = performance.now();
    const fieldGroup = buildField(scene);
    fieldCane = fieldGroup.getObjectByName('field_cane');
    fieldSarson = fieldGroup.getObjectByName('field_sarson');
    yield;

    // Wave 4 item 1 — the nahar (canal), MAP.md: "between the village and the
    // family's own fields... a crossing". Standalone (not folded into any of the
    // 5 merge-root groups above) since it's not a building and already merges its
    // own ~4 draw calls locally (src/canal.js) — scene.traverse() for colliders
    // still finds it regardless of where it's parented.
    scene.add(buildCanal());
    yield;

    // Item 3c (real playtest report — "the village reads as desert", "a village
    // called Amrai Khera has no plants in it") — 3 simple placeholder tree
    // species (src/trees.js), code-built, no new asset. Placements use real,
    // already-defined position constants (never invented coordinates): the
    // peepal goes exactly where the temple chabutra's own platform was already
    // built to hold a tree through (PEEPAL_PLATFORM_POS — see docs/parked.md's
    // "Bazaar item 4" entry, built without one for lack of a licensed model);
    // neem trees sit clear of the house/school compound walls (wallH=1.6
    // courtyard walls at HOUSE_CENTER.x +/- 9, school similarly — offset well
    // past that); babool trees sit just outside the field track loop's own
    // corners (TRACK_CORNERS), offset outward from FIELD_CENTER.
    templeGroup.add(buildTrees([{ kind: 'peepal', ...templeXZ(PEEPAL_PLATFORM_POS.x, PEEPAL_PLATFORM_POS.z), rotationY: 0.4, seed: 5 }]));
    yield;
    // Step E (2026-10-20, art director — "the village still reads as a
    // desert... instanced trees in clusters along lanes, around houses and the
    // chowk") — several more neem trees in real clusters (2-3 trees close
    // together, not single sentinels), still folding into the same shared
    // tree_foliage draw call regardless of count. Real anchor points: the house/
    // school courtyard edges (as before, now with a companion tree each), the
    // halwai's own lane frontage, and the bazaar chowk (CHOWK_CENTER).
    heroZoneGroup.add(
      buildTrees([
        { kind: 'neem', ...houseAt(-13, -4), rotationY: 1.1, seed: 11 },
        // the courtyard tree in its raised brick planter (docs/house-checklist.md item 7); planter top is y=0.55
        { kind: 'neem', ...houseAt(7, 3.4), y: 0.5, scale: 0.5, rotationY: 0.7, seed: 17 },
        // the school yard's neem in its raised brick ring (docs/school-checklist.md item 17); ring top y=0.26
        { kind: 'neem', ...schoolPt(-4.5, -6.2), y: 0.26, scale: 0.7, rotationY: 1.9, seed: 23 },
        { kind: 'neem', ...houseAt(-10.5, -6.5), rotationY: 2.6, seed: 13 },
        // the school yard's big shade tree with the tyre swing + stuck kite (tools/blender/build_school.py hangs them at this spot)
        { kind: 'neem', keep: true, ...schoolPt(+6.2, -1.0), scale: 1.35, rotationY: 0.3, seed: 31 },
        // a row of tall eucalyptus behind the school building (reference: slim pale-barked trees along the back wall)
        ...[-14, -9.5, -5, 4.5, 9, 13.5].map((dx, i) => ({ kind: 'eucalyptus', ...schoolPt(dx, 14.5 + (i % 2) * 1.2), rotationY: i, seed: 40 + i })),
        { kind: 'neem', ...schoolPt(-10, +16), rotationY: 2.3, seed: 12 }, // behind the main block (these two used to stand INSIDE the wings, poking through the roofs)
        { kind: 'neem', ...schoolPt(+6, +17), rotationY: 0.5, seed: 14 },
        { kind: 'neem', x: HALWAI_CENTER.x + 3, z: HALWAI_CENTER.z - 5, rotationY: 1.8, seed: 15 },
      ])
    );
    yield;
    bazaarGroup.add(
      buildTrees([
        { kind: 'neem', x: CHOWK_PLAZA.x - 3, z: CHOWK_PLAZA.z + 6, rotationY: 0.9, seed: 16 },
        { kind: 'neem', x: CHOWK_PLAZA.x + 7, z: CHOWK_PLAZA.z + 4, rotationY: 2.1, seed: 17 },
      ])
    );
    // Track-corner babools stay in the merged field group (streaming them pushed the hero zone view over 150 calls).
    fieldGroup.add(buildTrees([
        { kind: 'babool', x: TRACK_CORNERS[3].x - 4, z: TRACK_CORNERS[3].z - 4, rotationY: 0.7, seed: 21 }, // SW corner
        { kind: 'babool', x: TRACK_CORNERS[3].x - 7, z: TRACK_CORNERS[3].z - 2, rotationY: 1.3, seed: 24 },
        { kind: 'babool', x: TRACK_CORNERS[1].x + 4, z: TRACK_CORNERS[1].z + 4, rotationY: 2.9, seed: 22 }, // NE corner
        { kind: 'babool', x: TRACK_CORNERS[2].x + 4, z: TRACK_CORNERS[2].z - 4, rotationY: 1.6, seed: 23 }, // SE corner — NOT the NW corner (TRACK_CORNERS[0], {-40,25}), which sits only ~5m from the relocated tractor spawn (-45,26, item 1) and put a tree awkwardly right behind the parked tractor
        { kind: 'babool', x: TRACK_CORNERS[2].x + 6, z: TRACK_CORNERS[2].z - 1, rotationY: 0.2, seed: 25 },
      ]));
    // The mango baagh is zone-streamed (trees_baagh, below) so its tree LODs are not folded away by the static merge.
    MANGO_KNOCK_POSITIONS.forEach((pos, i) => registerMangoKnock(String(i), pos));
    yield;

    // Item 3b — low vegetation (grass tufts + scrub bushes), instanced (one
    // draw call per kind regardless of instance count — src/vegetation.js),
    // clustered (never an even scatter) along both edges of every real lane
    // segment the village actually has (same start/end/width those lanes are
    // built from, src/paths.js's buildStripSegment — never invented
    // coordinates) plus a few clusters against real building wall bases.
    // Step E (2026-10-20, art director — "grass and low shrubs at wall bases and
    // field edges", denser coverage) — same lane segments as before at higher
    // density (shorter everyMetres, more per cluster), plus many more wall-base
    // anchors: every side of the house/school courtyards, the halwai, both ends
    // of the bazaar row, the chowk/chabutra, and the temple's remaining sides.
    const vegAnchors = [
      ...lanesideClusters(HOUSE_CENTER, HALWAI_CENTER, 6, { everyMetres: 5, count: 6 }),
      ...lanesideClusters(HALWAI_CENTER, SCHOOL_CENTER, 6, { everyMetres: 5, count: 6 }),
      ...lanesideClusters(BAZAAR_LANE_START, BAZAAR_LANE_BEND, BAZAAR_LANE_ROW_WIDTH, { everyMetres: 5, count: 6 }),
      ...lanesideClusters(BAZAAR_LANE_BEND, BAZAAR_LANE_ARRIVE, BAZAAR_LANE_ROW_WIDTH, { everyMetres: 5, count: 6 }),
      ...lanesideClusters(BAZAAR_LANE_ARRIVE, bazaarXZ(BAZAAR_ROW_FRONTAGE_START.x, BAZAAR_ROW_FRONTAGE_START.z), BAZAAR_LANE_ROW_WIDTH, { everyMetres: 5, count: 6 }),
      ...lanesideClusters(TEMPLE_LANE_START, TEMPLE_LANE_BEND, TEMPLE_LANE_WIDTH, { everyMetres: 5, count: 6 }),
      ...lanesideClusters(TEMPLE_LANE_BEND, TEMPLE_LANE_ARRIVE, TEMPLE_LANE_WIDTH, { everyMetres: 5, count: 6 }),
      ...lanesideClusters(TRACK_CORNERS[0], TRACK_CORNERS[1], 5, { everyMetres: 14, margin: 2 }),
      ...lanesideClusters(TRACK_CORNERS[2], TRACK_CORNERS[3], 5, { everyMetres: 14, margin: 2 }),
      // Wall-base clusters at real building perimeters.
      { ...houseAt(-9.6, -2), radius: 1.6, count: 7 },
      { ...houseAt(9.6, 2), radius: 1.6, count: 7 },
      { ...houseAt(0, -8), radius: 1.8, count: 6 },
      { ...schoolPt(-15, 0), radius: 1.8, count: 6 },
      { ...schoolPt(+15, +5), radius: 1.8, count: 6 },
      { x: HALWAI_CENTER.x - 4, z: HALWAI_CENTER.z + 3, radius: 1.5, count: 5 },
      { ...bazaarXZ(BAZAAR_WEST_X - 1, BAZAAR_ROW_CZ), radius: 1.8, count: 8 },
      { ...bazaarXZ(BAZAAR_WEST_X - 1, BAZAAR_ROW_CZ + 10), radius: 1.6, count: 6 },
      { x: CHOWK_PLAZA.x, z: CHOWK_PLAZA.z - 6, radius: 1.8, count: 6 },
      { x: CHOWK_PLAZA.x - 8, z: CHOWK_PLAZA.z, radius: 1.6, count: 5 },
      { ...templeXZ(TEMPLE_POS.x + 9, TEMPLE_POS.z - 2), radius: 1.6, count: 6 },
      { ...templeXZ(TEMPLE_POS.x - 9, TEMPLE_POS.z + 3), radius: 1.6, count: 5 },
      { ...templeXZ(TEMPLE_POS.x, TEMPLE_POS.z + 9), radius: 1.6, count: 5 },
    ];
    const scrubAnchors = [
      ...lanesideClusters(TRACK_CORNERS[1], TRACK_CORNERS[2], 5, { everyMetres: 12, margin: 2.2, count: 4 }),
      ...lanesideClusters(TRACK_CORNERS[3], TRACK_CORNERS[0], 5, { everyMetres: 12, margin: 2.2, count: 4 }),
      ...lanesideClusters(TRACK_CORNERS[0], TRACK_CORNERS[1], 5, { everyMetres: 16, margin: 3.2, count: 3 }),
      ...lanesideClusters(TRACK_CORNERS[2], TRACK_CORNERS[3], 5, { everyMetres: 16, margin: 3.2, count: 3 }),
      { ...houseAt(-9.6, 4), radius: 1.3, count: 4 },
      { ...bazaarXZ(BAZAAR_EAST_X + 1.5, BAZAAR_ROW_CZ), radius: 1.5, count: 5 },
      { ...schoolPt(-15, +8), radius: 1.5, count: 4 },
    ];
    scene.add(buildVegetation(vegAnchors, scrubAnchors));
    yield;
    // Abadi house fronts: creepers, tulsi, marigold, banana (own mesh, only drawn when the abadi is in view).
    scene.add(buildGardenPlants(abadiGardenPlants()));
    yield;

    // Step E — "a few flowering plants (marigold, bougainvillea on walls)".
    // Marigold at the temple and its own flower stall (the single most obvious
    // real-world place marigolds would actually be), bougainvillea along the
    // chowk/chabutra's seating wall. Kept away from the hero zone on purpose —
    // CLAUDE.md's draw-call note asks for the hero zone's count to come DOWN,
    // not up, and this is a genuinely new InstancedMesh (one more draw call
    // wherever it's in view) rather than folding into an existing bucket.
    scene.add(
      buildGardenPlants([
        // Marigold beds at the flower stall and temple front.
        ...[-1.6, -0.5, 0.6, 1.7].map((dx) => ({ x: FLOWER_STALL_POS.x + dx, z: FLOWER_STALL_POS.z + 1.8, kind: GARDEN_KIND.MARIGOLD })),
        ...[-3, -1.5, 1.5, 3].map((dx) => ({ ...templeXZ(TEMPLE_POS.x + dx, TEMPLE_POS.z - 6), kind: GARDEN_KIND.MARIGOLD })),
        // Tulsi near the temple steps and the house courtyard corner.
        { ...templeXZ(TEMPLE_POS.x + 4.5, TEMPLE_POS.z - 5.5), kind: GARDEN_KIND.TULSI },
        { ...templeXZ(TEMPLE_POS.x - 4.5, TEMPLE_POS.z - 5.5), kind: GARDEN_KIND.TULSI },
        { ...houseAt(-9.6, 6.5), kind: GARDEN_KIND.TULSI },
        // Banana clumps: behind the house, by the temple and at the chowk.
        { ...houseAt(-11, 8), kind: GARDEN_KIND.BANANA },
        { ...houseAt(-13, 6), kind: GARDEN_KIND.BANANA, scale: 0.85 },
        { ...templeXZ(TEMPLE_POS.x - 10, TEMPLE_POS.z - 4), kind: GARDEN_KIND.BANANA },
        { x: CHOWK_PLAZA.x + 9, z: CHOWK_PLAZA.z - 6, kind: GARDEN_KIND.BANANA, scale: 0.9 },
        // Bougainvillea along the chowk seating wall and tea stall.
        { x: CHOWK_PLAZA.x + 3, z: CHOWK_PLAZA.z - 4, kind: GARDEN_KIND.BOUGAINVILLEA },
        { x: CHOWK_PLAZA.x - 3, z: CHOWK_PLAZA.z - 4, kind: GARDEN_KIND.BOUGAINVILLEA },
        { x: CHOWK_PLAZA.x, z: CHOWK_PLAZA.z - 4.3, kind: GARDEN_KIND.BOUGAINVILLEA, scale: 0.8 },
        { x: CHOWK_TEA_POS.x + 2, z: CHOWK_TEA_POS.z + 3, kind: GARDEN_KIND.BOUGAINVILLEA },
        // Wall creepers (money plant) climbing the bazaar row's back wall and east end.
        ...[0.5, 2.5, 4.5, 6.5].map((u, i) => ({ ...bazaarXZ(BAZAAR_WEST_X + 4.5 * u + (i % 2) * 0.6, BAZAAR_ROW_CZ + 2.75), kind: GARDEN_KIND.CREEPER, scale: 1.1 + (i % 3) * 0.15 })),
        { ...bazaarXZ(BAZAAR_EAST_X + 0.15, BAZAAR_ROW_CZ + 1), kind: GARDEN_KIND.CREEPER, scale: 1.1 },
        { ...bazaarXZ(BAZAAR_EAST_X + 0.15, BAZAAR_ROW_CZ - 1.2), kind: GARDEN_KIND.CREEPER, scale: 0.9 },
        // School compound (south wall at z-12 from centre, 4.8 m gate gap): creepers on the wall's
        // street side, marigold + tulsi flanking the gate, banana at the corners.
        ...[-13, -9.5, -6, 6, 9.5, 13].map((dx, i) => ({ ...schoolPt(+dx, -12.3), kind: GARDEN_KIND.CREEPER, scale: 0.6 + (i % 3) * 0.08 })),
        ...[-4.2, -3.6, 3.6, 4.2].map((dx) => ({ ...schoolPt(+dx, -11.2), kind: GARDEN_KIND.MARIGOLD })),
        // The two flower beds along the main verandah (tools/blender/build_school.py flower_bed, z +1.4..+2.6, x -8.6..-1 and 1..8.6):
        // real scanned gazania, one plant per ~0.9 m, jittered and scaled.
        ...[[-8.0, -1.6], [1.6, 8.0]].flatMap(([x0, x1], b) => Array.from({ length: 8 }, (_, i) => ({
          x: SCHOOL_CENTER.x + x0 + ((x1 - x0) * (i + 0.5)) / 8 + Math.sin(i * 12.9 + b) * 0.15,
          z: SCHOOL_CENTER.z + 2.0 + Math.sin(i * 7.7 + b * 3) * 0.28,
          y: 0.2, kind: GARDEN_KIND.MARIGOLD, scale: 1.1 + 0.3 * Math.abs(Math.sin(i * 3.1 + b)),
        }))),
        { ...schoolPt(-3.4, -13.2), kind: GARDEN_KIND.TULSI, scale: 0.9 },
        { ...schoolPt(+3.4, -13.2), kind: GARDEN_KIND.TULSI, scale: 0.9 },
        { ...schoolPt(-16.5, -12.8), kind: GARDEN_KIND.BANANA },
        { ...schoolPt(+16.5, -12.8), kind: GARDEN_KIND.BANANA, scale: 0.9 },
      ])
    );

    yield;
    const backgroundHousesGroup = buildBackgroundHouses(scene, buildingKit);
    bgHousesGroup = backgroundHousesGroup;
    cameraObstacles.push(backgroundHousesGroup); // camRig already holds this array by reference
    yield;
    villageHouses = createVillageHouses(scene); // src/villageHouses.js, distance-gated per cluster in the frame loop
    cameraObstacles.push(villageHouses.group);
    {
      const nh = initNewMapHouses(scene); // S7 WIRING (houses): ?layout=new only; builds itself, LOD rides the camera, colliders rebuilt when it stands
      if (nh && nh.group) cameraObstacles.push(nh.group);
      // 24 Nov playtest items 4/5 (NEW_HOUSES, src/kit/houses.js, is only populated once nh.ready resolves - the old
      // abadi doorstep-prop system this reuses, src/villageProps.js, is otherwise empty under ?layout=new).
      if (nh && nh.ready) nh.ready.then(() => {
        // propCells() always names a cell 'props_<gridkey>', so two separate calls (plants/furniture) would collide
        // and silently overwrite one another in zoneManager's name map - prefix each distinctly.
        for (const cell of propCells(newHousePlantSites())) zoneManager.register(`newhouse_plant_${cell.id}`, { detail: true, x: cell.x, z: cell.z, buildRadius: 60, teardownRadius: 75, build: () => createPropCell(cell, PLANT_MODELS) });
        for (const cell of propCells(newHouseFurnitureSites())) zoneManager.register(`newhouse_furn_${cell.id}`, { detail: true, x: cell.x, z: cell.z, buildRadius: 60, teardownRadius: 75, build: () => createPropCell(cell) });
      }).catch(() => {});
    }
    yield;
    buildingKit.finalize(scene); // flush the background houses' plinth/pilaster instances too
    yield;

    // Headroom pass (docs/parked.md) — one village-wide merge across every static
    // building group now that everything (hero zone, shops, bazaar/chowk,
    // background houses, field) is in the scene, folding same-material meshes
    // together regardless of which building added them (texturedWallBox/
    // texturedThickBox/etc already share one cached Material per texture family +
    // tiling + roughness across the whole village, so this is safe — see
    // src/mergeUtils.js). Scoped to exactly these 5 static roots, never `scene`
    // itself — scene also holds the player, vehicles and NPCs, and merging an
    // animated mesh detaches it from the group that moves it every frame.
    // Skipped subtrees are every asset slot (assetSlots.js) whose `hide` list, or
    // whose interaction code, holds a direct reference to a specific mesh captured
    // before this merge runs: `halwai_shop` (whole-building slot), `charpai` and
    // `hand_pump` (house interior prop slots), `pump_water`/`tulsi_water` (the
    // pump/tulsi interaction's flashed water meshes) — folding any of these into a
    // merged mesh would make that captured reference stale.
    //
    // Merged output goes into its own group (not loose into `scene`) and that group
    // is pushed into `cameraObstacles` — the 5 source groups are what the camera rig
    // was colliding against for occlusion, and this merge empties them of everything
    // except the skipped subtrees, so without this the camera would start clipping
    // through every merged wall/roof.
    // tools/collider-audit.js / tools/trolley-drive-test.js — snapshot each
    // building's real world-space footprint from its own geometry, one bbox
    // per direct named child of each static root, WHILE those children still
    // hold their own meshes (the merge below strips every mesh out of them,
    // leaving empty named Groups that would give Box3.setFromObject nothing to
    // measure). Never hand-typed: reads the same live geometry the merge is
    // about to fold away.
    buildingFootprints = [];
    for (const root of [heroZoneGroup, shopsGroup, bazaarGroup, templeGroup, backgroundHousesGroup]) {
      for (const child of root.children) {
        if (!child.name) continue;
        const box = new THREE.Box3().setFromObject(child, true);
        if (isFinite(box.min.x)) {
          buildingFootprints.push({
            name: child.name,
            root: root.name,
            minX: box.min.x,
            maxX: box.max.x,
            minZ: box.min.z,
            maxZ: box.max.z,
          });
        } else {
          // No mesh geometry directly under this child (e.g. buildTeaStall()/
          // buildGeneralStore()'s own small named group is just a position
          // anchor — the real wall meshes it stands at were added to a shared
          // sibling like `shop_walls`). Still worth a 1m marker footprint
          // around its real world position so tools/trolley-drive-test.js has
          // a real, geometry-derived approach target for it.
          child.updateWorldMatrix(true, false);
          const p = new THREE.Vector3().setFromMatrixPosition(child.matrixWorld);
          if (isFinite(p.x)) {
            buildingFootprints.push({ name: child.name, root: root.name, minX: p.x - 1, maxX: p.x + 1, minZ: p.z - 1, maxZ: p.z + 1 });
          }
        }
      }
    }

    // Item 1d — count every collider box tagged on a source mesh BEFORE the
    // merge below folds it away, so it can be compared against
    // STATIC_COLLIDERS.length after initStaticColliders() runs (see
    // getStaticColliders()). Same two tag conventions mergeUtils.js's
    // collectColliderBoxes() reads: a live `userData.collider === true` leaf
    // (1 box, computed here) or an already-collected `userData.colliderBoxes`
    // array from an earlier per-building merge pass (its own length).
    preMergeColliderCount = 0;
    for (const root of [heroZoneGroup, shopsGroup, bazaarGroup, templeGroup, backgroundHousesGroup, fieldGroup]) {
      root.traverse((obj) => {
        if (obj.userData.collider === true) preMergeColliderCount += 1;
        if (Array.isArray(obj.userData.colliderBoxes)) preMergeColliderCount += obj.userData.colliderBoxes.length;
      });
    }
    yield;

    const villageStaticGroup = new THREE.Group();
    villageStaticGroup.name = 'village_static_merged';
    scene.add(villageStaticGroup);
    const _mg0 = performance.now(); // L2 boot profile
    mergeAcrossGroups([heroZoneGroup, shopsGroup, bazaarGroup, templeGroup, backgroundHousesGroup, fieldGroup, ...['small_shops', 'vendors', 'village_oddities', 'nostalgia', 'wall_writing', 'life_scenes', 'zero_milestone', 'village_furniture', 'village_fixtures', 'village_furniture2', 'vendors2', 'milk_centre', 'life_scenes_2', 'road_events', 'cyclist_events', 'chauraha_edges', 'chauraha_island', 'village_furniture3', 'village_furniture4'].map((n) => scene.getObjectByName(n)).filter(Boolean)], villageStaticGroup, {
      skipNames: ['game_decals', 'rangoli', 'tv_screen', 'net_cloth', 'furniture2_wall_paint', 'tyre', 'zero_milestone_flagpole', 'halwai_shop', 'charpai', 'hand_pump', 'pump_water', 'tulsi_water', 'house_shell_old', 'house_yard_old', 'school_old', 'tea_old', 'store_old', 'bazaar_row_old', 'bazaar_shopfronts', 'bazaar_interiors', 'tea_stall_chowk', 'chowk_plaza', 'temple_old', 'flower_stall', 'new_shops_old', 'bg_houses_old'],
    });
    cameraObstacles.push(villageStaticGroup);
    villageStaticGroup.traverse((o) => { if (o.userData.distGate) distGated.push(o); });
    _lm.mergeMs = performance.now() - _mg0;
    yield;

    // Structural fix (playtest) — derive every static collider from the real,
    // now-fully-built scene graph, once, here (after the merges above, which
    // themselves preserve each source wall/counter's real collider — see
    // src/mergeUtils.js). Nothing in this codebase hand-types a collider box
    // matched to a building's coordinates anymore; if a building moves, this
    // picks up the new position automatically because it reads the same mesh.
    const _cl0 = performance.now();
    initStaticColliders(scene);
    _lm.collidersMs = performance.now() - _cl0;
    yield;

    // Zone streaming (src/zoneManager.js, CLAUDE.md's draw-call-budget plan) — the
    // first real zone-streamed content: a stationary cattle herd + a few street
    // dogs (docs/FINISH_LINE.md's Animals line), built only while the player is
    // actually near the field, torn down again once they leave. Placed in the open
    // margin between the crop rows and the dirt track's north side (src/field.js —
    // crops span roughly x:[-33,73] z:[-58,18], the track's own north edge sits at
    // z=25), clear of both. Decorative/static only this pass (no roaming, no
    // vehicle-blocking collision) — a real moving herd is a bigger feature than
    // this pass's "recognisable, present in the world" bar.
    const zoneManager = createZoneManager(scene); // local until every zone is registered; published at the end (setZoneManager)
    zoneManager.setGate([{ x: OPENING_SPAWN.x, z: OPENING_SPAWN.z }], GATE_RADIUS); // start area only before Play (the ready gate re-asserts it, with a saved position too)
    // Every streamed place has a drop-in model slot: public/assets/models/<zone name>.glb replaces its placeholder (src/siteSlots.js).
    zoneManager.hooks.onBuild = (name, group) => wireSiteSlot(assetSlots, name, group);
    // Big far landmarks are drawn from much further out (they stand in open ground, well past the hero-zone cameras); small detail zones keep their own radius (src/zoneManager.js).
    const LANDMARK_VIS = 215;
    // A1 props: street lamps along the bazaar and temple lanes, streamed per lane
    // segment (the hero zone sits at the 150 draw-call ceiling, so lamps only
    // exist once the player is within ~8 m of that stretch of lane).
    for (const [name, from, to, width, lampType] of [
      ['lamps_bazaar_a', BAZAAR_LANE_BEND, { x: -58, z: BAZAAR_LANE_START.z + 1.5 }, BAZAAR_LANE_ROW_WIDTH, 'solar'], // the x=-58 leg south of the bend; drawn bend->south so the lamp lands on the west verge, not inside the house compound
      ['lamps_bazaar_b', BAZAAR_LANE_BEND, BAZAAR_LANE_ARRIVE, BAZAAR_LANE_ROW_WIDTH, 'solar'], // newer panchayat solar LEDs
      ['lamps_temple_a', TEMPLE_LANE_START, TEMPLE_LANE_BEND, TEMPLE_LANE_WIDTH, 'rcc'],
      ['lamps_temple_b', TEMPLE_LANE_BEND, TEMPLE_LANE_ARRIVE, TEMPLE_LANE_WIDTH, 'rcc'],
    ]) {
      zoneManager.register(name, {
        detail: true,
        x: (from.x + to.x) / 2,
        z: (from.z + to.z) / 2,
        buildRadius: 8 + Math.hypot(to.x - from.x, to.z - from.z) / 2,
        teardownRadius: 9 + Math.hypot(to.x - from.x, to.z - from.z) / 2,
        build: () => createStreetLamps([{ from, to, width }], { type: lampType, everyMetres: lampType === 'rcc' ? 14 : 22 }),
      });
    }
    // Solar LEDs along the abadi galis (east, west, south), in chunks of at most 36 m so each streams only when the player is near that stretch.
    for (const [id, a, b, width] of [['e1', { x: -37, z: 76 }, { x: 36, z: 76 }, 4], ['e2', { x: -6, z: 76 }, { x: -6, z: 130 }, 3.5], ['w1', { x: -84, z: 21 }, { x: -84, z: 104 }, 4], ['s1', { x: -100, z: 140 }, { x: -38, z: 140 }, 4], ['h1', { x: -45, z: 50 }, { x: -45, z: 93 }, 9]]) {
      const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 36);
      for (let i = 0; i < n; i++) {
        const from = { x: a.x + (b.x - a.x) * (i / n), z: a.z + (b.z - a.z) * (i / n) };
        const to = { x: a.x + (b.x - a.x) * ((i + 1) / n), z: a.z + (b.z - a.z) * ((i + 1) / n) };
        const half = Math.hypot(to.x - from.x, to.z - from.z) / 2;
        zoneManager.register(`lamps_gali_${id}_${i}`, {
          detail: true,
          x: (from.x + to.x) / 2,
          z: (from.z + to.z) / 2,
          buildRadius: 8 + Math.max(half, 20),
          teardownRadius: 9 + Math.max(half, 20),
          build: () => {
            const g = new THREE.Group();
            g.name = `gali_${id}_${i}_zone`;
            g.add(createStreetLamps([{ from, to, width }], { type: 'solar', everyMetres: 18 }));
            g.add(createGaliEdging(from, to, width, `gali_edge_${id}_${i}`)); // kerbs + open drain (A-2c), hero lane included
            return g;
          },
        });
      }
    }
    // Solar LEDs along the longer east-road spurs (the short ones, under 28 m, are one lamp's reach from the road). Same per-leg streaming as the galis.
    for (const leg of spurLegs()) {
      if (leg.len < 28) continue;
      const half = leg.len / 2;
      zoneManager.register(`lamps_${leg.id}`, {
        detail: true,
        x: (leg.a.x + leg.b.x) / 2,
        z: (leg.a.z + leg.b.z) / 2,
        buildRadius: 8 + Math.max(half, 20),
        teardownRadius: 9 + Math.max(half, 20),
        build: () => createStreetLamps([{ from: leg.a, to: leg.b, width: leg.w }], { type: 'solar', everyMetres: 24 }),
      });
    }
    // MAP.md landmarks: paani ki tanki + bijli transformer (tallest structure; radius capped at 90 m because the hero zone sits at exactly 150 draw calls and the
    // validator camera camera at (-48,30) is 96 m away; widen once hero-zone calls drop). MAP.md gives no coordinate: open ground just north-east of the school yard. Streamed
    // because the hero zone sits at the draw-call ceiling.
    zoneManager.register('water_tank', {
      x: -22,
      z: 122,
      buildRadius: 90,
      teardownRadius: 110,
      detail: true, // hero zone sits at the draw-call ceiling; see the note above
      build: () => createWaterTankProp({ x: -22, z: 122 }),
    });
    // MAP.md farm and water sites (no coordinates in MAP.md; open ground picked, see src/farmSites.js).
    zoneManager.register('pond', { ...pt('pond'), buildRadius: 55, teardownRadius: 70, build: () => createPond(pt('pond')) });
    // Two buffalo cooling off at the pond's muddy bank (one InstancedMesh, streamed with the pond).
    zoneManager.register('pond_buffalo', {
      detail: true, x: pt('pond').x, z: pt('pond').z, buildRadius: 55, teardownRadius: 70,
      build: () => {
        const group = new THREE.Group();
        group.name = 'zone_pond_buffalo';
        const herd = createCattleHerd([
          { x: pt('pond').x + 7.8, z: pt('pond').z + 2.9, y: dipHeightRaw(pt('pond').x + 7.8, pt('pond').z + 2.9), rotationY: 1.2, buffalo: true }, // standing down the dug bank (25 Nov: offsets x 0.7 with the smaller pond, were 11.2 / 4.2)
          { x: pt('pond').x + 6.7, z: pt('pond').z + 4.9, y: dipHeightRaw(pt('pond').x + 6.7, pt('pond').z + 4.9), rotationY: 2.3, buffalo: true }, // was 9.6 / 7.0
        ]);
        group.add(herd.mesh);
        return { group, onFrame: (dt) => herd.update(dt) };
      },
    });
    const MAP_HAY = { x: -101.7 + 600, z: 133.5 };
    zoneManager.register('map_haystacks', { ...MAP_HAY, buildRadius: 50, teardownRadius: 65, build: () => createMapHaystacks(MAP_HAY) }); // the map's three 6 m stacks (1 Nov plan)
    const DUNG_YARD = { x: -128 + 600, z: 131.5 };
    zoneManager.register('dung_cake_yard', { ...DUNG_YARD, buildRadius: 50, teardownRadius: 65, build: () => createDungCakeYard(DUNG_YARD) }); // the map's uple drying yard (1 Nov plan)
    yield;
    registerRideNooks(zoneManager); // everyday scenes on every bare road/lane stretch (src/rideNooks.js, docs/ride-nooks-2026-11-07.md)
    registerLongWalks(zoneManager); // wells, shrines, gates, haystacks, buffalo, pumps along every walk over 20 s (src/longWalks.js)
    const FP = (n, x, z, items, r = 40) => zoneManager.register(n, { x: x + 600, z, buildRadius: r, teardownRadius: r + 15, build: () => createFieldPropSite(n, { x: x + 600, z }, items.map((i) => ({ ...i, x: i.x + 600 }))) });
    FP('map_well', -205.5, -22.1, [{ part: 'well', x: -205.5, z: -22.1, solid: [4.2, 4.2] }]); // the map's village well (1 Nov plan); 25 Nov (J) roads empty: slid 1.5 m north (z -20.6 -> -22.1), was 0.54 m on cross_road
    FP('map_field_gate', -27, 188.5, [{ part: 'field_gate', x: -33.3, z: 188.5, solid: [0.9, 0.9] }, { part: 'field_gate_b', x: -20.4, z: 188.5, ry: Math.PI, solid: [0.9, 0.9] }]);
    FP('map_field_gate_wheat', 9, -152.2, [{ part: 'field_gate', x: 3.6, z: -152.2, solid: [0.9, 0.9] }, { part: 'field_gate_b', x: 14.4, z: -152.2, ry: Math.PI, solid: [0.9, 0.9] }]);
    // map_field_shrine removed: she does not want standalone shrines (7 Nov)
    FP('map_culvert', 144.5, 30.9, [{ part: 'culvert', x: 144.5, z: 30.9 }]);
    // DROPPED 2 Nov (PARALLEL phase 1): the map strip lies inside the highway (x 798-812, N-S); a wall/channel across the road is worse than no culvert.
    // FP('map_culvert_2', 203.05, 30.2, [{ part: 'culvert', x: 203.40, z: 27.88, ry: 1.4224, solid: [0.9, 4.6] }, { part: 'culvert_b', x: 202.70, z: 32.52, ry: -1.7191, solid: [0.9, 4.6] }], 30); // the map's second culvert strip (2.7 x 9.4 m, turn 8.5): two 4.6 m ends side by side
    // the map's field channel (1 Nov plan water.field_channel), (208.9,-9.4) to (197.1,69.8) + 600 east; flat and walkable, the second culvert stands on it
    // DROPPED 2 Nov (PARALLEL phase 1): the map strip lies inside the highway (x 798-812, N-S); a wall/channel across the road is worse than no culvert.
    // zoneManager.register('map_field_channel', { x: 803 + 0, z: 30.2, buildRadius: 70, teardownRadius: 90, build: () => buildFieldChannel({ x: 808.9, z: -9.4 }, { x: 797.1, z: 69.8 }) });
    const GOODS = { x: 14.5 + 600, z: 48.1 };
    const GOODS_SOLIDS = [{ x: -4.5, z: 0, w: 0.3, d: 10.44 }, { x: 4.5, z: 0, w: 0.3, d: 10.44 }, { x: -3.095, z: 5.22, w: 3.11, d: 0.3 }, { x: 3.075, z: 5.22, w: 3.15, d: 0.3 }];
    // NOT built: its presence at the map spot makes the old general store's buy point (620, 47.4) unreachable on foot (check 6), see NEEDS_YOU.
    zoneManager.register('goods_yard', { ...GOODS, buildRadius: 45, teardownRadius: 60, build: () => turnSiteGroup(createYardSite('goods_yard', 'goods_yard.glb', GOODS, GOODS_SOLIDS), -99.7 * Math.PI / 180) }); // the map's kirana goods yard (1 Nov plan, turn 99.7); its store-side wall has no collider because the old general store's buy point sits on that wall line
    const GHER = { x: 38 + 600, z: 41.5 };
    const GHER_SOLIDS = [{ x: -4.55, z: -2.05, w: 0.3, d: 11.95 }, { x: 4.55, z: -2.05, w: 0.3, d: 11.95 }, { x: -3.15, z: -7.9, w: 3.1, d: 0.3 }, { x: 3.15, z: -7.9, w: 3.1, d: 0.3 }, { x: 0, z: 3.82, w: 9.3, d: 0.3 }];
    zoneManager.register('gher_yard', { ...GHER, buildRadius: 45, teardownRadius: 60, build: () => turnSiteGroup(createYardSite('gher_yard', 'gher_yard.glb', GHER, GHER_SOLIDS), -5 * Math.PI / 180) }); // the map's family cattle and tractor yard (1 Nov plan, turn 5)
    // the map's four house plot walls round the haveli (1 Nov plan, places 'House plots round the haveli'): one GLB per plot,
    // origin = plot centroid, each at its own turn (tools/blender/build_house_plots.py); gates open on the haveli courtyard.
    for (const [n, x, z, deg, solids] of [
      ['house_plots_1', 6.05, -33.05, -8.865, [{ x: 0, z: -5.968, w: 10.692, d: 0.3 }, { x: -1.63, z: 5.968, w: 7.431, d: 0.3 }, { x: 4.63, z: 5.968, w: 1.431, d: 0.3 }, { x: -5.516, z: 0, w: 0.3, d: 11.596 }, { x: 5.516, z: 0, w: 0.3, d: 11.596 }, { x: -5.516, z: -5.968, w: 0.4, d: 0.4 }, { x: -5.516, z: 5.968, w: 0.4, d: 0.4 }, { x: 5.516, z: -5.968, w: 0.4, d: 0.4 }, { x: 5.516, z: 5.968, w: 0.4, d: 0.4 }, { x: 2.085, z: 5.968, w: 0.44, d: 0.44 }, { x: 3.915, z: 5.968, w: 0.44, d: 0.44 }]],
      ['house_plots_2', 8.225, -19.2, -8.865, [{ x: 0, z: -6.021, w: 10.642, d: 0.3 }, { x: 0, z: 6.021, w: 10.642, d: 0.3 }, { x: -5.491, z: 0, w: 0.3, d: 11.703 }, { x: 5.491, z: -3.958, w: 0.3, d: 3.786 }, { x: 5.491, z: 2.758, w: 0.3, d: 6.186 }, { x: -5.491, z: -6.021, w: 0.4, d: 0.4 }, { x: -5.491, z: 6.021, w: 0.4, d: 0.4 }, { x: 5.491, z: -6.021, w: 0.4, d: 0.4 }, { x: 5.491, z: 6.021, w: 0.4, d: 0.4 }, { x: 5.491, z: -2.065, w: 0.44, d: 0.44 }, { x: 5.491, z: -0.335, w: 0.44, d: 0.44 }]],
      ['house_plots_3', 19.4, -34.05, 7.319, [{ x: 0, z: -4.992, w: 10.65, d: 0.3 }, { x: -2.307, z: 4.992, w: 6.035, d: 0.3 }, { x: 3.907, z: 4.992, w: 2.835, d: 0.3 }, { x: -5.495, z: 0, w: 0.3, d: 9.645 }, { x: 5.495, z: 0, w: 0.3, d: 9.645 }, { x: -5.495, z: -4.992, w: 0.4, d: 0.4 }, { x: -5.495, z: 4.992, w: 0.4, d: 0.4 }, { x: 5.495, z: -4.992, w: 0.4, d: 0.4 }, { x: 5.495, z: 4.992, w: 0.4, d: 0.4 }, { x: 0.71, z: 4.992, w: 0.44, d: 0.44 }, { x: 2.49, z: 4.992, w: 0.44, d: 0.44 }]],
      ['house_plots_4', 20.275, -10.5, 5.194, [{ x: -3.784, z: -5.018, w: 3.088, d: 0.3 }, { x: 2.384, z: -5.018, w: 5.888, d: 0.3 }, { x: 0, z: 5.018, w: 10.656, d: 0.3 }, { x: -5.498, z: 0, w: 0.3, d: 9.696 }, { x: 5.498, z: 0, w: 0.3, d: 9.696 }, { x: -5.498, z: -5.018, w: 0.4, d: 0.4 }, { x: -5.498, z: 5.018, w: 0.4, d: 0.4 }, { x: 5.498, z: -5.018, w: 0.4, d: 0.4 }, { x: 5.498, z: 5.018, w: 0.4, d: 0.4 }, { x: -2.24, z: -5.018, w: 0.44, d: 0.44 }, { x: -0.56, z: -5.018, w: 0.44, d: 0.44 }]],
    ]) {
      const at = { x: x + 600, z };
      if (onNewRoad(at.x, at.z, 5.5)) continue; // 26 Nov: no object on a road
      zoneManager.register(n, { ...at, buildRadius: 45, teardownRadius: 60, build: () => turnSiteGroup(createYardSite(n, n + '.glb', at, solids), -deg * Math.PI / 180) });
    }
    // the map's roadside-place compound walls (1 Nov plan, compound_walls): low walls with the map's gate gaps, colliders per 2 m.
    // 4 Nov: walls are merged per 80 m cell (one wall mesh and one plant mesh per cell, not per place) to save draw calls.
    const wallCells = new Map();
    for (const entry of MAP_COMPOUND_WALLS) {
      if (entry.name === 'Village TV house' || entry.name === 'Flour mill') continue; // 3 Nov: both turned to face the Council lane; their own yard walls replace these
      if (entry.name === 'Wholesale grain market') continue; // 9 Nov (D4): the mandi yard now runs N-S from the highway kerb to the farm loop (src/anchors.js), so her back wall at z -190 would cut across the weighbridge; the yard's back end is its own way out
      const f = entry.lines[0][0];
      const key = `${Math.floor((f[0] + 600) / 80)}_${Math.floor(f[1] / 80)}`;
      if (!wallCells.has(key)) wallCells.set(key, { name: key, lines: [] });
      wallCells.get(key).lines.push(...entry.lines);
    }
    for (const entry of wallCells.values()) {
      const xs = entry.lines.flat(); const at = { x: xs.reduce((s, p) => s + p[0], 0) / xs.length + 600, z: xs.reduce((s, p) => s + p[1], 0) / xs.length };
      const reach = Math.max(...xs.map((p) => Math.hypot(p[0] + 600 - at.x, p[1] - at.z)));
      zoneManager.register(`map_wall_${entry.name}`, { ...at, buildRadius: 50 + reach, teardownRadius: 65 + reach, build: () => createMapCompoundWall(entry, createBoundaryWall, THREE).group });
    }
    // 'tea_haystacks' no longer built: the 1 Nov map places no haystacks by the tea stall and the old +600 spot stood in open ground.
    // 'tubewell' old code-built copy is no longer built: the map-placed v2 yard stands at the same anchor (1 Nov map move).
    zoneManager.register('johad', { ...pt('johad'), buildRadius: 45, teardownRadius: 60, build: () => createJohad(pt('johad')) });
    // 'khalihan' old code-built copy is no longer built: the map-placed v2 yard stands at the same anchor (1 Nov map move).
    zoneManager.register('anganwadi', { visibleRadius: 90, ...pt('anganwadi'), buildRadius: 40, teardownRadius: 52, build: () => turnSiteGroup(createAnganwadi(pt('anganwadi')), ANCHORS.anganwadi.ry) });
    // 'dudh_dairy' old code-built copy is no longer built: the map-placed v2 yard stands at the same anchor (1 Nov map move).
    // MAP.md abadi places with no coordinates; open ground at the village edge. Faith buildings are peripheral scenery only, no gameplay.
    zoneManager.register('health_subcentre', { ...pt('health'), buildRadius: 40, teardownRadius: 52, build: () => createHealthSubCentre(pt('health')) });
    // 'chemist' standalone shop is no longer built: the map merges it into bazaar unit 3 (1 Nov map move).
    zoneManager.register('masjid', { visibleRadius: LANDMARK_VIS, ...pt('masjid'), buildRadius: 45, teardownRadius: 58, build: () => createMasjid(pt('masjid')) });
    zoneManager.register('gurudwara', { ...pt('gurudwara'), buildRadius: 45, teardownRadius: 58, build: () => turnSiteGroup(createGurudwara(pt('gurudwara')), ANCHORS.gurudwara.ry) });
    // More MAP.md abadi/edge places, no coordinates given; open ground picked. Highway is the east edge (x 205), the modern boundary.
    // 'tv_house' old code-built copy is no longer built: the map-placed v2 yard stands at the same anchor (1 Nov map move).
    // 'manihari' standalone stall is no longer built: the map merges it into bazaar unit 7 (1 Nov map move).
    zoneManager.register('sabzi_rehris', { ...pt('sabzi'), buildRadius: 38, teardownRadius: 50, build: () => turnSiteGroup(createSabziRehris(pt('sabzi')), ANCHORS.sabzi.ry) });
    zoneManager.register('jain_mandir', { visibleRadius: LANDMARK_VIS, ...pt('jain'), buildRadius: 45, teardownRadius: 58, build: () => createJainMandir(pt('jain')) });
    // Real CC0 doorstep props (stools, buckets, baskets, pots...) at the abadi rows, streamed per 36 m cell (src/villageProps.js).
    for (const cell of propCells(abadiPropSites())) zoneManager.register(cell.id, { detail: true, x: cell.x, z: cell.z, buildRadius: 60, teardownRadius: 75, build: () => createPropCell(cell) });
    // Rooftop clutter (tanks, antennas, dishes, solar panels, brick stacks) on the abadi roofs, streamed per 36 m cell (src/rooftops.js).
    for (const cell of roofCells(abadiRoofSites())) zoneManager.register(cell.id, { detail: true, x: cell.x, z: cell.z, buildRadius: 30, teardownRadius: 40, build: () => createRoofCell(cell) });
    // A-2c milestone stones on the east approach (src/milestones.js; positions and distances derived from PLACES).
    for (const site of milestoneSites()) zoneManager.register(site.id, { detail: true, x: site.x, z: site.z, buildRadius: 60, teardownRadius: 75, build: () => createMilestone(site) });
    // East road (src/eastRoad.js): the east gali carried on to the highway, one streamed zone per leg: earth bed, edging, drain, solar lamps and neem shade.
    for (const leg of [...roadLegs(), ...spurLegs()]) {
      const mx = (leg.a.x + leg.b.x) / 2, mz = (leg.a.z + leg.b.z) / 2, half = leg.len / 2;
      zoneManager.register(leg.id, {
        detail: true, x: mx, z: mz, buildRadius: (leg.bare ? 16 : leg.w ? 24 : 45) + half, teardownRadius: (leg.bare ? 28 : leg.w ? 36 : 58) + half, // bare spurs are plain earth: built late so they cost no draw calls in the bazaar view
        build: () => {
          const g = new THREE.Group(); // lamps and trees are built in world coordinates, so they sit beside the (turned) leg, not inside it
          g.name = leg.id + '_zone';
          g.add(createEastRoadLeg(leg));
          if (!leg.bare) g.add(createStreetLamps([{ from: leg.a, to: leg.b, width: leg.w || 5 }], { type: 'solar', everyMetres: leg.w ? 45 : 28 }));
          const ux = (leg.b.x - leg.a.x) / leg.len, uz = (leg.b.z - leg.a.z) / leg.len, trees = [];
          for (let k = 0; k < Math.floor(leg.len / 22); k++) {
            const t = (k + 0.5 + ((leg.i + k) % 2) * 0.2) * 22, side = (leg.i + k) % 3 === 0 ? 1 : -1, off = (leg.w ? 5 : 8) + ((leg.i * 5 + k * 3) % 5);
            trees.push({ kind: ['neem', 'neem', 'babool', 'peepal'][(leg.i + k) % 4], x: leg.a.x + ux * t - uz * off * side, z: leg.a.z + uz * t + ux * off * side, seed: 60 + leg.i * 7 + k, rotationY: (leg.i + k) * 1.3 });
          }
          if (trees.length && !leg.bare) g.add(buildTrees(trees));
          return g;
        },
      });
    }
    // Street life on the east road: villagers (capsule placeholders until the 29 Oct models) walking its south edge, each pacing one stretch.
    // 4 Dec: retired. Real bystanders (women/men/kids) and lane traffic with seated riders replace these capsules; owner asked who the blue capsule riding beside the bicycle was.
    if (false) for (const [id, s0, s1, tint, speed] of [['east_road_walkers_a', 18, 95, 0x8a5a44, 1.1], ['east_road_walkers_b', 105, 175, 0x5f7f6a, 1.3]]) {
      const p0 = roadAt((s0 + s1) / 2);
      zoneManager.register(id, {
        detail: true, x: p0.x, z: p0.z, buildRadius: 55, teardownRadius: 70,
        build: () => {
          const group = new THREE.Group();
          group.name = 'zone_' + id;
          const edge = (s) => { const r = roadAt(s); return { x: r.x - r.uz * 1.6, z: r.z + r.ux * 1.6 }; };
          const a = edge(s0), b = edge(s1);
          const npc = createNPC(tint, a, Math.PI / 2, 'npc_' + id);
          group.add(npc);
          const walk = createWaypointLoop(npc, [a, edge((s0 + s1) / 2), b, edge((s0 + s1) / 2)], { speed, pauseSeconds: 4 });
          return { group, onFrame: (dt) => walk(dt) };
        },
      });
    }
    // A cyclist (placeholder rider on a real bicycle model) rides the north edge of the east road, end to end and back.
    if (false) { // 4 Dec: retired, see above (this was the blue capsule on a bicycle)
      const s0 = 30, s1 = 170, p0 = roadAt((s0 + s1) / 2);
      zoneManager.register('east_road_cyclist', {
        detail: true, x: p0.x, z: p0.z, buildRadius: 75, teardownRadius: 90,
        build: () => {
          const group = new THREE.Group();
          group.name = 'zone_east_road_cyclist';
          const edge = (s) => { const r = roadAt(s); return { x: r.x + r.uz * 1.6, z: r.z - r.ux * 1.6 }; };
          const a = edge(s0), b = edge(s1);
          const rider = createNPC(0x4a5f86, a, 0, 'npc_east_road_cyclist');
          const bike = buildBikeGroup();
          bike.group.rotation.y = Math.PI; // bike front is -Z, routines face +Z
          rider.add(bike.group);
          const legs = createRiderLegs(rider, [0.28, -0.15], [1.15, -0.62], 0.34); // legs pedal with the wheels (src/riderLegs.js)
          bike.group.traverse((o) => { if (o.isMesh) markFigure(o); }); // the bike is never the surface its own rider stands on (G3 walker ground)
          group.add(rider);
          const ride = createWaypointLoop(rider, (() => {
            const out = []; for (let s = s0; s <= s1; s += 10) out.push(edge(s)); // follow the road's bends, not a straight chord
            return out.concat(out.slice(1, -1).reverse());
          })(), { speed: 3.2, pauseSeconds: 3 });
          const last = new THREE.Vector3().copy(rider.position);
          return { group, onFrame: (dt) => {
            ride(dt);
            const moved = rider.position.distanceTo(last); last.copy(rider.position);
            const v = dt > 0 ? moved / dt : 0;
            updateWheel(bike.frontWheel, { linearSpeed: v, radius: 0.34, dt });
            updateWheel(bike.rearWheel, { linearSpeed: v, radius: 0.34, dt });
            legs.update(v, dt);
          } };
        },
      });
    }
    zoneManager.register('highway', { visibleRadius: LANDMARK_VIS, ...pt('highway'), buildRadius: 95, teardownRadius: 110, build: () => createHighwayCluster(pt('highway')) });
    // MAP.md: jalebi + samosa stall (bazaar lane), mela ground (SW), gurukul and khel maidan (SE). No coordinates given; open ground picked.
    // A1g: ONE carrom scene in the common area at the chowk (east of the tea stall, in front of the bazaar), not in any lane or vehicle route.
    if (!onNewRoad(-46 + OLD_SHIFT.x, 5.5, 3)) zoneManager.register('carrom_scene', { detail: true, x: -46 + OLD_SHIFT.x, z: 5.5, buildRadius: 22, teardownRadius: 30, build: () => createCarromScene({ x: -46 + OLD_SHIFT.x, z: 5.5 }, 'carrom_scene', 0.3) });
    // Laundry corners also stand at the lane edge, on the non-drain side, so the lane stays clear for carts and cattle.
    for (const [id, x0, z, ry] of [['lane_laundry_e1', 3, 78.55, 0.04], ['lane_laundry_w1', -86.55, 74, Math.PI / 2 + 0.06], ['lane_laundry_s1', -58, 142.55, -0.05], ['lane_laundry_e2', -3.5, 104, Math.PI / 2 + 0.05], ['lane_laundry_w2', -72, 18.5, 0.04]]) {
      const x = x0 + OLD_SHIFT.x; // the old lanes ride east with the old village
      if (onNewRoad(x, z, 3)) continue; // 26 Nov: no object on a road
      zoneManager.register(id, { detail: true, x, z, buildRadius: 32, teardownRadius: 44, build: () => createLaneLaundry({ x, z }, id, ry) });
    }
    // Water corners stand at the lane edge on the side away from the open drain (kerb + 0.6 m), spout facing the lane.
    for (const [id, x, z, ry] of [['lane_water_e1', 16, 78.6, Math.PI + 0.05], ['lane_water_w1', -86.6, 90, Math.PI / 2 + 0.08], ['lane_water_s1', -44, 142.6, Math.PI - 0.06], ['lane_water_e2', -3.6, 122, -Math.PI / 2 + 0.07], ['lane_water_w2', -65.5, 18.6, 0.05]]) {
      if (onNewRoad(x, z, 3)) continue; // 26 Nov: no object on a road
      zoneManager.register(id, { detail: true, x, z, buildRadius: 32, teardownRadius: 44, build: () => createLaneWaterCorner({ x, z }, id, ry) });
    }
    // Cattle resting in the abadi lanes (MAP.md street life), one InstancedMesh each, streamed with the lane games.
    const LANE_SITE_CENTRES = [[-63, 22.5], /* banta stall: streamed in its own zone, so its colliders don't exist yet when the animals pick a spot */ [-12, 75.7], [-82.8, 58], [-74, 141.2], [-4.9, 90], [-79, 22.6], [3, 78.55], [-86.55, 74], [-58, 142.55], [-3.5, 104], [-72, 18.5], [16, 78.6], [-86.6, 90], [-44, 142.6], [-3.6, 122], [-65.5, 18.6]];
    for (const [id, x, z, ry] of [['lane_cattle_e1', -12, 84, 1.5], ['lane_cattle_w1', -82.8, 70, 0.3], ['lane_cattle_s1', -62, 141.2, 1.7], ['lane_cattle_e2', -4.9, 113, 0.3], ['lane_cattle_w2', -58, 24, 0.2]]) {
      zoneManager.register(id, {
        detail: true, x, z, buildRadius: 32, teardownRadius: 44,
        build: () => {
          const group = new THREE.Group();
          group.name = 'zone_' + id;
          // Each animal takes the first offset that clears the real colliders (a fixed offset put three
          // buffalo inside lane walls, found by the dev guard); no clear spot means that animal is left out.
          // Other lane sites (games, laundry, water) stream in separately, so their colliders may not exist yet: keep clear of their centres too.
          const spot = (offsets, radius) => {
            for (const [dx, dz] of offsets) {
              const px = x + dx, pz = z + dz;
              if (LANE_SITE_CENTRES.some((c) => Math.hypot(c[0] - px, c[1] - pz) < 5)) continue;
              if (minSignedDistanceToColliders({ x: px, z: pz }, radius, STATIC_COLLIDERS) >= 0.1) return { x: px, z: pz };
            }
            return null;
          };
          const cow = spot([[0, 0], [0, -2], [0, 2]], 0.9);
          const buffalo = spot([[2, 1.4], [-2, 1.4], [3.2, 1.4], [-3.2, 1.4], [3.2, -1.4], [-3.2, -1.4], [0, 3.4], [0, -3.4]], 0.9);
          const dog = spot([[-2.5, -1.2], [2.5, -1.2], [-2.5, 1.2], [2.5, 1.2]], 0.4);
          const cattle = createCattleHerd([cow && { ...cow, rotationY: ry }, buffalo && { ...buffalo, rotationY: ry + 0.5, buffalo: true }].filter(Boolean));
          const dogs = createDogPack([dog && { ...dog, rotationY: ry + 2.2 }].filter(Boolean));
          group.add(cattle.mesh, dogs.mesh);
          return { group, onFrame: (dt) => { cattle.update(dt); dogs.update(dt); } };
        },
      });
    }
    zoneManager.register('jalebi_stall', { ...pt('jalebi'), buildRadius: 35, teardownRadius: 48, build: () => turnSiteGroup(createJalebiStall(pt('jalebi')), ANCHORS.jalebi.ry) });
    zoneManager.register('banta_shop', { visibleRadius: 350, ...pt('banta'), buildRadius: 30, teardownRadius: 42, build: () => turnSiteGroup(createBantaShop(pt('banta')), ANCHORS.banta.ry) });
    zoneManager.register('chaat_thela', { visibleRadius: 350, ...pt('chaat'), buildRadius: 30, teardownRadius: 42, build: () => turnSiteGroup(createChaatThela(pt('chaat')), ANCHORS.chaat.ry) });
    zoneManager.register('mela_ground', { ...pt('mela'), buildRadius: 65, teardownRadius: 80, build: () => turnSiteGroup(createMelaGround(pt('mela')), ANCHORS.mela.ry) }); // 26 Nov: on in the final map (it lists 'mela' at 782,-103); was parked in the old layout only (22 Nov).
    if (isNewLayout()) import('./kit/railway.js').then((m) => m.registerRailway(zoneManager)).catch((e) => console.warn('railway did not register', e)); // 26 Nov: west railway (map new_rail*, new_platform, new_boom, new_signal, station), streams with zones after Play
    // 'gurukul' old code-built copy is no longer built: the map-placed v2 yard stands at the same anchor (1 Nov map move).
    // STAGING YARD (src/stagingYard.js, table in src/stagedPlaces.js): newly built places wait on their own pads east of the mandi until the map is laid out.
    yield;
    registerStagingYard(zoneManager, LANDMARK_VIS);
    yield;
    // The 1 Nov map's roads and lanes (src/mapRoads.js), 4 streamed quadrants, one merged draw call each.
    for (const c of ROAD_CHUNKS) zoneManager.register(c.id, { visibleRadius: 320, x: c.x, z: c.z, buildRadius: 300, teardownRadius: 360, build: () => createMapRoads(c.id) });
    { // 25 Nov: the road quadrant under the spawn (and under a saved position) is part of the Play gate, so the highway surface is drawn in the first frame (the chunk centres are 130+ m away, outside the 40 m ring)
      const sg = loadSavedGame(), at = [OPENING_SPAWN]; if (sg && sg.player && Number.isFinite(sg.player.x) && Number.isFinite(sg.player.z)) at.push(sg.player);
      for (const c of ROAD_CHUNKS) if (at.some((p) => p.x >= c.rect.x0 && p.x < c.rect.x1 && p.z >= c.rect.z0 && p.z < c.rect.z1)) { const z = zoneManager.zones.get(c.id); if (z) z.forceBuild = true; }
    }
    // Dirt tracks to the places the map left without a way in (src/dirtTracks.js), one merged draw call.
    zoneManager.register('dirt_tracks', { visibleRadius: 320, x: DIRT_TRACKS_ZONE.x, z: DIRT_TRACKS_ZONE.z, buildRadius: 300, teardownRadius: 360, build: () => createDirtTracks() });
    // Solar LEDs along the map's village lanes, per 36 m chunk so each streams only near the player (the lanes themselves are the strips above).
    for (const leg of mapLampLegs()) {
      zoneManager.register(`lamps_map_${leg.id}`, {
        detail: true,
        x: (leg.a.x + leg.b.x) / 2,
        z: (leg.a.z + leg.b.z) / 2,
        buildRadius: 8 + leg.len / 2,
        teardownRadius: 9 + leg.len / 2,
        build: () => createStreetLamps([{ from: leg.a, to: leg.b, width: leg.w }], { type: 'solar', everyMetres: 26, clear: isNewLayout() ? mapBandClearance : null }),
      });
    }
    // 'khel_maidan' old code-built copy is no longer built: the map-placed v2 yard stands at the same anchor (1 Nov map move).
    // MAP.md: mandi, the town market past the highway (paved, warehouse scale). No coordinates given; east of the highway at x 226.
    zoneManager.register('mandi', { visibleRadius: LANDMARK_VIS, ...pt('mandi'), buildRadius: 70, teardownRadius: 85, build: () => turnSiteGroup(createMandi(pt('mandi')), ANCHORS.mandi.ry) });
    // MAP.md organic village edge: low compound walls closing the abadi's west, south and east sides, gaps where lanes leave.
    // dropped 2 Nov (old outline, empty ground since the map move): zoneManager.register('edge_wall_w', { detail: true, x: -101, z: 66, buildRadius: 55, teardownRadius: 68, build: () => createBoundaryWall({ x: -101, z: 66 }, 'edge_wall_w', [{ a: { x: -101, z: 34 }, b: { x: -101, z: 100 } }], [{ x: -101, z: 62, w: 3.5 }]) });
    // dropped 2 Nov (old outline, empty ground since the map move): zoneManager.register('edge_wall_s', { detail: true, x: -70, z: 157, buildRadius: 55, teardownRadius: 68, build: () => createBoundaryWall({ x: -70, z: 157 }, 'edge_wall_s', [{ a: { x: -104, z: 157 }, b: { x: -38, z: 157 } }], [{ x: -72, z: 157, w: 4 }]) });
    // dropped 2 Nov (old outline, empty ground since the map move): zoneManager.register('edge_wall_e', { detail: true, x: 46, z: 78, buildRadius: 50, teardownRadius: 62, build: () => createBoundaryWall({ x: 46, z: 78 }, 'edge_wall_e', [{ a: { x: 46, z: 58 }, b: { x: 46, z: 100 } }], [{ x: 46, z: 76, w: 4 }]) });
    // Continuations of the edge wall: south-centre (stops at the sugarcane belt, x 0), west lower half (gap where lane S1 leaves), east lower half (stops at the cane belt, z 135).
    // dropped 2 Nov (old outline, empty ground since the map move): zoneManager.register('edge_wall_s2', { detail: true, x: -19, z: 157, buildRadius: 40, teardownRadius: 52, build: () => createBoundaryWall({ x: -19, z: 157 }, 'edge_wall_s2', [{ a: { x: -38, z: 157 }, b: { x: 0, z: 157 } }], [{ x: -6, z: 157, w: 4 }]) });
    // dropped 2 Nov (old outline, empty ground since the map move): zoneManager.register('edge_wall_w2', { detail: true, x: -101, z: 128, buildRadius: 45, teardownRadius: 58, build: () => createBoundaryWall({ x: -101, z: 128 }, 'edge_wall_w2', [{ a: { x: -101, z: 100 }, b: { x: -101, z: 157 } }], [{ x: -101, z: 140, w: 4.5 }]) });
    // dropped 2 Nov (old outline, empty ground since the map move): zoneManager.register('edge_wall_e2', { detail: true, x: 46, z: 118, buildRadius: 35, teardownRadius: 48, build: () => createBoundaryWall({ x: 46, z: 118 }, 'edge_wall_e2', [{ a: { x: 46, z: 100 }, b: { x: 46, z: 135 } }]) });
    // dropped 2 Nov (old outline, empty ground since the map move): zoneManager.register('edge_wall_e0', { detail: true, x: 46, z: 40, buildRadius: 35, teardownRadius: 48, build: () => createBoundaryWall({ x: 46, z: 40 }, 'edge_wall_e0', [{ a: { x: 46, z: 21 }, b: { x: 46, z: 58 } }]) });
    // dropped 2 Nov (old outline, empty ground since the map move): zoneManager.register('edge_wall_e3', { detail: true, x: 46, z: 146, buildRadius: 30, teardownRadius: 42, build: () => createBoundaryWall({ x: 46, z: 146 }, 'edge_wall_e3', [{ a: { x: 46, z: 135 }, b: { x: 46, z: 157 } }]) });
    // dropped 2 Nov (old outline, empty ground since the map move): zoneManager.register('edge_wall_w0', { detail: true, x: -101, z: 27, buildRadius: 30, teardownRadius: 42, build: () => createBoundaryWall({ x: -101, z: 27 }, 'edge_wall_w0', [{ a: { x: -101, z: 21 }, b: { x: -101, z: 34 } }]) });
    // dropped 2 Nov (old outline, empty ground since the map move): zoneManager.register('edge_wall_n0', { detail: true, x: -80, z: 21, buildRadius: 40, teardownRadius: 52, build: () => createBoundaryWall({ x: -80, z: 21 }, 'edge_wall_n0', [{ a: { x: -101, z: 21 }, b: { x: -58, z: 21 } }], [{ x: -88, z: 21, w: 3.5 }]) });
    // MAP.md: old haveli (east, quiet) and gaushala (village edge). No coordinates given; open ground picked.
    zoneManager.register('old_haveli', { visibleRadius: LANDMARK_VIS, ...pt('haveli'), buildRadius: 50, teardownRadius: 65, build: () => turnSiteGroup(createOldHaveli(pt('haveli')), ANCHORS.haveli.ry) });
    zoneManager.register('gaushala', { ...pt('gaushala'), buildRadius: 40, teardownRadius: 52, build: () => { const g = turnSiteGroup(createGaushala(pt('gaushala')), ANCHORS.gaushala.ry); const herd = createGaushalaCattle(pt('gaushala'), ANCHORS.gaushala.ry); const wrap = new THREE.Group(); wrap.name = 'gaushala_wrap'; wrap.add(g, herd.mesh); return { group: wrap, onFrame: herd.update }; } }); // 7 Dec (BUG_BASH 17): 12 cattle in the shed bays and yard (src/gaushalaCattle.js)
    // Neighbour's small orchard (MAP.md): 2 mango trees at the northern edge of the sugarcane belt.
    zoneManager.register('neighbour_orchard', { visibleRadius: 110, x: ANCHORS.cane.x - 1, z: ANCHORS.cane.z - 24, buildRadius: 60, teardownRadius: 75, build: () => { const g = buildTrees([
      { kind: 'mango', x: ANCHORS.cane.x - 9, z: ANCHORS.cane.z - 25, seed: 11, scale: 0.85 },
      { kind: 'mango', x: ANCHORS.cane.x + 6, z: ANCHORS.cane.z - 23, seed: 12, scale: 0.8, rotationY: 1.2 },
    ]); mergeGroupByMaterial(g); return g; } });
    // Outskirts shade trees (A3 "reads green"): small streamed clusters by the village-edge sites.
    // Unmerged, so the per-tree distance LOD works. No coordinates in MAP.md; open ground picked.
    zoneManager.register('trees_baagh', { x: BAAGH_POSITION.x, z: BAAGH_POSITION.z, buildRadius: 26, teardownRadius: 36, build: () => { const g = buildTrees(MANGO_TREE_PLACEMENTS); mergeGroupByMaterial(g); return g; } }); // merged: 2 draw calls, the hero-zone budget has no room for per-tree LODs
    const outskirtTrees = (name, x, z, trees) => zoneManager.register(name, { x, z, buildRadius: 70, teardownRadius: 85, build: () => buildTrees(trees) });
    { const A = pt('pond'); outskirtTrees('trees_pond', A.x, A.z, [
      { kind: 'neem', x: A.x + -18, z: A.z + -10, seed: 21 }, { kind: 'peepal', x: A.x + 20, z: A.z + 12, seed: 22, rotationY: 0.8 }, { kind: 'babool', x: A.x + -16, z: A.z + 14, seed: 23 },
    ]); }
    { const A = pt('johad'); outskirtTrees('trees_johad', A.x, A.z, [
      { kind: 'babool', x: A.x + -16, z: A.z + -9, seed: 24 }, { kind: 'neem', x: A.x + 18, z: A.z + 13, seed: 25, rotationY: 2.0 }, { kind: 'babool', x: A.x + -14, z: A.z + 15, seed: 26, rotationY: 1.0 },
    ]); }
    { const A = pt('haveli'); outskirtTrees('trees_haveli', A.x, A.z, [
      { kind: 'peepal', x: A.x + -18, z: A.z + 12, seed: 27 }, { kind: 'neem', x: A.x + 20, z: A.z + -16, seed: 28, rotationY: 0.5 },
    ]); }
    { const A = pt('gaushala'); outskirtTrees('trees_gaushala', A.x, A.z, [
      { kind: 'neem', x: A.x + 19, z: A.z + -15, seed: 29 }, { kind: 'peepal', x: A.x + -21, z: A.z + 15, seed: 30, rotationY: 1.4 },
    ]); }
    zoneManager.register('sugarcane_belt', { visibleRadius: 120, x: ANCHORS.cane.x, z: ANCHORS.cane.z, buildRadius: 70, teardownRadius: 85, build: () => createSugarcaneBelt({ x0: ANCHORS.cane.x - 21, z0: ANCHORS.cane.z - 17, width: 42, depth: 34 }) });
    zoneManager.register('field_animals', {
      detail: true,
      x: FIELD_CENTER.x,
      z: FIELD_CENTER.z + 41, // map move: these graze along the field's south track, offsets from the field centre as built at (20,-20)
      buildRadius: 45,
      build: () => {
        const group = new THREE.Group();
        group.name = 'zone_field_animals';
        const cattle = createCattleHerd([
          { x: FIELD_CENTER.x + (-25), z: FIELD_CENTER.z + 40, rotationY: 0.3 },
          { x: FIELD_CENTER.x + (-17), z: FIELD_CENTER.z + 42, rotationY: -0.6 },
          { x: FIELD_CENTER.x + (-8), z: FIELD_CENTER.z + 39.5, rotationY: 1.2, buffalo: true },
          { x: FIELD_CENTER.x + (0), z: FIELD_CENTER.z + 41.5, rotationY: -1.0 },
          { x: FIELD_CENTER.x + (10.5), z: FIELD_CENTER.z + 40, rotationY: 0.5, buffalo: true }, // 25 Nov roads empty (G): was +8 (2.9 m from the wheat track centre line), now 5.3 m, inside the east half of the field
          { x: FIELD_CENTER.x + (16), z: FIELD_CENTER.z + 42, rotationY: -0.2 },
        ]);
        const dogs = createDogPack([
          { x: FIELD_CENTER.x + (-12), z: FIELD_CENTER.z + 39, rotationY: 1.8 },
          { x: FIELD_CENTER.x + (4), z: FIELD_CENTER.z + 42.5, rotationY: -1.4 },
        ]);
        group.add(cattle.mesh, dogs.mesh);
        return {
          group,
          onFrame: (dt) => {
            cattle.update(dt);
            dogs.update(dt);
          },
        };
      },
    });
    initLayoutWiring({ zoneManager, scene, player }); // S7 WIRING (layout): no-op under ?layout=old
    setZoneManager(zoneManager);
    _lm.deferredEnd = performance.now();
  }

  const audio = new AudioEngine();
  createVillageSounds(audio, () => (mountedVehicle ? mountedVehicle.group.position : player.position));
  // Props and vehicles (src/propGate.js): registered now (free), bytes prefetched at low priority once the title has painted,
  // streamed in a ring around the player after Play. ?off=props / ?off=vehicles still switch them off.
  const propPos = () => (mountedVehicle ? mountedVehicle.group.position : player.position);
  const propGround = (x, z) => groundHeightAt(x, z, 0);
  setPropGateRenderer(renderer, (g) => { const _rt = renderer.getRenderTarget(); renderer.setRenderTarget(composer.inputBuffer); const p = renderer.compileAsync(g, camera, scene); renderer.setRenderTarget(_rt); return p; }, camera);
  const REVIEW = /[?&]review=1/.test(location.search); // the test prop rows near x 600-612, z 27-58 are for review only, never loaded for players
  if (REVIEW && !DBG_OFF.has('vehicles')) registerPilotVehicles(propGround);
  if (!DBG_OFF.has('vehicles')) { try { registerVillageVehicles(scene, propGround); } catch (e) { console.warn('[village_vehicles]', e); } }
  if (!DBG_OFF.has('vehicles') && isNewLayout()) import('./busTrain.js').then((m) => m.registerBusTrain(scene, propGround)).catch((e) => console.warn('[bus_train]', e)); // 4 Dec: generic bus on the highway verge + static LHB coach on the station track
if (!DBG_OFF.has('props3d')) {
  try { registerFarmProps(scene, propGround); } catch (e) { console.warn('[placed_props_farm]', e); }
  try { registerNewProps(scene, propGround); } catch (e) { console.warn('[placed_props_new]', e); }
  try { registerShopProps(scene, propGround); } catch (e) { console.warn('[placed_props_shops]', e); }
  try { registerChowkProps(scene, propGround); } catch (e) { console.warn('[placed_props_chowk]', e); }
  try { registerBullCarts(scene, propGround); } catch (e) { console.warn('[bull_carts]', e); }
  try { registerUnwiredProps(scene, propGround); } catch (e) { console.warn('[unwired_props]', e); }
  try { registerVendorCarts(scene, propGround); } catch (e) { console.warn('[vendor_carts]', e); }
}
  if (REVIEW && !DBG_OFF.has('props')) registerFreeProps(propGround);
  const savedGame = loadSavedGame(); // item 7 — read once, before the title screen decides Play-vs-Continue
  const gateSpawns = [{ x: OPENING_SPAWN.x, z: OPENING_SPAWN.z }]; // the gate and the prefetch use the saved position too when a save has one
  const contSpawn = new URLSearchParams(window.location.search).get('at') ? null : savedSpawn(savedGame); // 5 Dec: Continue lands here (safeSpawn'd), so the gate waits on the same point
  if (contSpawn) gateSpawns.push({ x: contSpawn.x, z: contSpawn.z });
  startGate(scene, propPos, gateSpawns, requestColliderRebuild); // loads the spawn-ring props now, the Play button waits for them
  { // the rest is prefetched (one file at a time) once the title gets its 'ready' class, and keeps going after Play
    const ov = document.getElementById('start-overlay');
    const go = () => startPrefetch(gateSpawns);
    if (!ov || ov.classList.contains('ready')) go();
    else { const mo = new MutationObserver(() => { if (ov.classList.contains('ready')) { mo.disconnect(); go(); } }); mo.observe(ov, { attributes: true, attributeFilter: ['class'] }); }
  }
  let started = false, playerPet = null, pickBake = 0;
  setupStartOverlay({
    isTouch: touch,
    hasSave: !!savedGame,
    character: getCharacter(),
    travel: getTravel(),
    onPick: (id, trav) => { if (trav === 'walk') return; clearTimeout(pickBake); pickBake = setTimeout(() => { try { playerCycle.attachRider(assetSlots, null, id); } catch (e) { /* the bake is retried at Start */ } }, 350); }, // 6 Dec: the rider bake starts the moment a character card is tapped (not at Start); 350 ms after the LAST tap, so flipping between the two cards never bakes both; walkers skip it (C bakes it later)
    onChoose: (id, trav) => { clearTimeout(pickBake); setCharacter(id); setTravel(trav); if (getTravel() === 'walk') onCycle = false; else { onCycle = true; playerCycle.attachRider(assetSlots, null, getCharacter()); } }, // 5 Dec: walk starts on foot (no rider download; C mounts later and bakes it then). 6 Dec: bicycle and tractor both start on the bicycle (the tractor is reached by its icon on a broad road); idempotent when onPick already baked this rider
    storyDone: !!(savedGame && (ERRANDS_ON || savedGame.roam?.paperDone) && (savedGame.roam?.storyDone || savedGame.questStep === 'all_complete' || savedGame.questStep === 'free_roam')), // 16 Dec: matches continueFromSave
    onStart: (isContinue) => {
      started = true; markPlaying(); farRelease(); farSlotsRelease(); // 16 Dec: never later than the press, even if the loader gate is still running
      if (isContinue && contSpawn) { player.position.set(contSpawn.x, 0, contSpawn.z); if (contSpawn.yaw !== null) camRig.yaw = contSpawn.yaw; } // 5 Dec: Continue restores the saved spot and facing, never the opening point
      { const sv = isContinue ? savedVehicle(savedGame) : null, playQ = new URLSearchParams(window.location.search).get('play'); // 6 Dec: Continue restores the vehicle she was riding (older saves: the chosen travel)
        if (isContinue && !playQ && (sv === 'walk' || (sv === null && getTravel() === 'walk'))) onCycle = false;
        if (sv === 'tractor') setTimeout(() => restoreSavedVehicle('tractor', player.position.x, player.position.z, contSpawn && contSpawn.yaw !== null ? contSpawn.yaw : undefined), 1500); // after the first frames, so colliders and the crowd are in place; refused (bicycle) when it would not fit
      }
      setTimeout(() => { startPlayerPet({ scene, player, groundAt: (x, z, y) => Math.max(groundHeightAt(x, z, y), moverSurfaceAt(scene, x, z, y || 0, 0.25)), resolveMove, personBoxes: (self) => otherVehicleBoxes(null).concat(crowdMod.personBoxes(self, self.position.x, self.position.z)) , isRiding: () => onCycle, getRide: () => ({ heading: cycleHeading, speed: cycleSpeed }) }).then((p) => { playerPet = p; }).catch((e) => console.warn('[player_pet]', e)); }, 2500); // lazy: after Play, after the first frames
      setTimeout(() => { makeBystanders(); import('./parkedOwners.js').then((m) => m.releaseParkedOwners()).catch(() => {}); }, 3000); // 9 Dec: walker models download after the press, behind the first seconds of play
      makePostPlaySystems(); // 6 Dec: normally already built behind the title (setReadyGate), so Continue does not wait for their downloads; this is the fallback
      // D2 (6 Dec, second-loading-screen fix): the builders just above (posters, roaming traffic, bystanders) add new
      // materials to `scene` synchronously. Without a compile here, their shader programs compile inside the first
      // renderOK composer.render() call instead — one long blocking task, measured ~6.3s (tmp/cont-prof.mjs profile,
      // docs/handoff.md 6 Dec). Compile them off that path first, same as the pre-Play gate does (setReadyGate above);
      // renderOK only flips once that resolves, so the (still-visible) title screen absorbs the cost instead of a stall
      // right after it. No change to what builds or when — only when its shaders get compiled.
      const compileThenShow = () => { preCompile().catch(() => {}).then(() => { renderOK = true; _lm.lateHeldFrame = performance.now(); }); };
      if (gateFinished) { renderOK = true; _lm.lateHeldFrame = performance.now(); preCompile().catch(() => {}); } // 7 Dec: the loader did all of it; the village draws this frame, no title kept up, no 'Starting'
      else if (isLateDone() && deferredMapsDone()) compileThenShow(); else Promise.allSettled([lateDone(), deferredMapsReady()]).then(compileThenShow); // never a half-built village on screen, nor one still missing its normal/roughness maps (src/deferredMaps.js)
      _lm.playPressed = performance.now(); holdGraceUntil = _lm.playPressed + 10000; postPressWarmUntil = _lm.playPressed + 60000; // D1: no 3D frame under the opaque title; its first-frame cost (textures/shaders already warmed) lands here
      startStreaming(scene, propPos, { x: player.position.x, z: player.position.z }, requestColliderRebuild); // props are already ready (the title gate waited for them); the ring takes over
      minimap.setActive(true);
      audio.start(); // must happen inside this gesture handler to unlock on iOS/Safari
      seedAndPrune(); // 3 s later: cache what this visit loaded, drop old builds (src/swRegister.js)
      if (!touch) input.requestPointerLock();

      if (isContinue) {
        // Continue (item 7) — resumes quest progress, skips the new-player tutorial.
        continueFromSave(savedGame);
        return;
      }

      // One-time tutorial (item 2) — how to move and how to interact, dismissed by
      // the very next key or tap rather than needing a deliberate click on the panel.
      // Deferred a beat: the pointerdown that just started the game would otherwise
      // still be bubbling to window when dialogue.say() runs, and Dialogue's own
      // any-tap-dismiss listener (also on window) would catch that same event and
      // close the tutorial in the same frame it opened.
      setTimeout(() => {
        dialogue.say(
          [
            {
              hi: touch
                ? 'जॉयस्टिक से चलें। किसी के पास जाकर नीचे का बटन दबाएं।'
                : 'WASD या तीर कुंजियों से चलें। किसी के पास जाकर E दबाएं।',
              en: touch ? 'Move with the joystick. Tap the button below when close to someone.' : 'Move with WASD or arrow keys. Press E when close to someone.',
            },
          ],
          null,
          { anyKey: true }
        );
      }, 400);
    },
  });

  // renderer.info is reset on every internal renderer.render() call; the composer
  // makes several per frame (RenderPass, EffectPass), so auto-reset would leave only
  // the last pass's (a full-screen triangle) stats. Reset once per frame ourselves.
  renderer.info.autoReset = false;

  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const moveDir = new THREE.Vector3();
  let lastTime = performance.now();

  // Interaction prompt (item 2) — key badge + bilingual label, centre-lower, pulses
  // once each time it transitions from hidden to visible.
  const interactHint = document.getElementById('interact-hint');
  const interactHiEl = document.getElementById('interact-hi');
  const interactEnEl = document.getElementById('interact-en');
  let interactPromptVisible = false;

  function setInteractPrompt(hi, en) {
    interactHiEl.textContent = hi;
    interactEnEl.textContent = en;
    if (!interactPromptVisible) {
      interactHint.classList.remove('pulse');
      void interactHint.offsetWidth; // force reflow so the animation can restart
      interactHint.classList.add('pulse');
    }
    interactPromptVisible = true;
    interactHint.classList.add('visible');
  }

  function hideInteractPrompt() {
    interactPromptVisible = false;
    interactHint.classList.remove('visible', 'pulse');
  }

  // Bugfix 2/4 — trolley attach/detach's own prompt (index.html #attach-hint), fully
  // separate from the mount/dismount one above: different DOM element, different key
  // badge (F, not E), different InputController flag (consumeAttach(), not
  // consumeInteract()). Shown only on the frames attaching/detaching is actually
  // possible, same shape as setInteractPrompt/hideInteractPrompt but no pulse.
  const attachHint = document.getElementById('attach-hint');
  const attachHiEl = document.getElementById('attach-hi');
  const attachEnEl = document.getElementById('attach-en');

  function setAttachPrompt(hi, en) {
    attachHiEl.textContent = hi;
    attachEnEl.textContent = en;
    attachHint.classList.add('visible');
  }

  function hideAttachPrompt() {
    attachHint.classList.remove('visible');
  }

  let mountedVehicle = null;

  const dialogue = new Dialogue();

  // The errand (item 3) — one small in-memory state object, no save system.
  const quest = createQuestState();
  createAmbientBeds(audio, () => ({ day: dayProgressForQuestStep(quest.step), night: night.mix })); // afternoon cicada drone (src/ambientBeds.js)
  // Free roam (docs/MISSIONS_PLAN.md): the part of the quest state that survives the story and is saved with it.
  const roamSnapshot = () => ({ paperNext: quest.paperNext | 0, paperDone: !!quest.paperDone, storyDone: quest.storyDone, pocket: quest.pocket, discovered: quest.discovered, jobsDone: quest.jobsDone, marbles: quest.marbles, kites: quest.kites, mangoVarieties: quest.mangoVarieties, records: quest.records });
  const freeRoam = createFreeRoam({
    quest,
    getPlayerPos: () => (mountedVehicle ? mountedVehicle.group.position : player.position),
    onChange: () => {
      if (started) saveGame({ questStep: quest.step, quality: currentQuality, roam: roamSnapshot() });
    },
    onVisit: (place) => {
      const ok = visitPlace(place);
      if (ok) pauseMenu.close();
      return ok;
    },
    onPinTask: (p) => { pinnedTask = p ? { x: p.x, z: p.z } : null; },
    // Tasks list: jump forward to a later mission by landing on the hub step just before it (the same clean
    // "talk to X" states Continue restores), with carried counters reset so nothing on screen contradicts the state.
    onSetMission: (hubStep) => {
      if (quest.step === QUEST_STEPS.KURTA_STOLEN) return false; // monkey chase in progress
      quest.step = hubStep;
      quest.sacksCollected = 0;
      quest.sacksDelivered = 0;
      quest.money = 0;
      quest.mangoesCollected = 0;
      sisterFollowing = false;
      pinnedTask = null;
      updateObjective();
      return true;
    },
  });
  // 8 Dec (row 33): the main characters not scripted above stand at their story places; a name card shows the first time the player comes within 6 m (src/heroCast.js)
  let heroCast = null;
  try { heroCast = createHeroCast({ scene, assetSlots, quest, getPlayerPos: () => (mountedVehicle ? mountedVehicle.group.position : player.position), crowd: crowdMod, onSeen: () => { if (started) saveGame({ questStep: quest.step, quality: currentQuality, roam: roamSnapshot() }); } }); } catch (e) { console.warn('[heroCast]', e); }

  // 14 Dec (her call): the morning paper round is the release story (src/paperRound.js); the eight errands are hidden (?story=errands).
  let paperRound = null;
  try {
    const heroAt = (key, anchor) => () => { const h = heroCast && heroCast.heroes && heroCast.heroes.find((x) => x.e && x.e.key === key); if (h && h.group) { const v = new THREE.Vector3(); h.group.getWorldPosition(v); return { x: v.x, z: v.z }; } const a = ANCHORS[anchor]; return a ? { x: a.x, z: a.z } : null; };
    paperRound = createPaperRound({
      scene, quest, dialogue, audio,
      getPlayerPos: () => (mountedVehicle ? mountedVehicle.group.position : player.position),
      getYaw: () => (mountedVehicle ? mountedVehicle.group.rotation.y : player.rotation.y),
      groundAt: (x, z) => groundHeightAt(x, z, 0),
      inBuilding: (x, z, pad) => paperInBuilding(x, z, pad),
      get: {
        chowkidar: () => { try { const c = paperChowkidarSpot(); return c ? { x: c.x + Math.sin(c.yaw || 0) * 1.6, z: c.z + Math.cos(c.yaw || 0) * 1.6 } : null; } catch (e) { return null; } },
        hero: heroAt,
        postman: () => ({ x: postmanNpc.position.x, z: postmanNpc.position.z }),
        teacher: () => ({ x: TEACHER_POSITION.x, z: TEACHER_POSITION.z }),
        maa: () => ({ x: MAA_POSITION.x, z: MAA_POSITION.z }),
      },
      onChange: () => updateObjective(),
      onFinish: () => { quest.paperDone = true; quest.step = QUEST_STEPS.ALL_COMPLETE; updateObjective(); showEndCard(QUEST_STEPS.ALL_COMPLETE); },
      canAct: () => { try { return !dialogue.isOpen && !pauseMenu.isOpen(); } catch (e) { return !dialogue.isOpen; } },
    });
    window.__paper = paperRound; // tests and ?at checks
    paperRound.setToast((en, hi) => { try { freeRoam.toast(en, hi); } catch (e) { /* toast not ready */ } });
  } catch (e) { console.warn('[paperRound]', e); }
  const objectivePanel = document.getElementById('objective-panel');
  const objectiveHiEl = document.getElementById('objective-hi');
  const objectiveEnEl = document.getElementById('objective-en');
  const moneyPanel = document.getElementById('money-panel');
  const moneyEnEl = document.getElementById('money-en');
  const moneyHiEl = document.getElementById('money-hi');
  const endCard = document.getElementById('end-card');
  const endEnEl = document.getElementById('end-en');
  const endHiEl = document.getElementById('end-hi');
  const endContinueBtn = document.getElementById('end-continue-btn');
  const playAgainBtn = document.getElementById('play-again-btn');
  const endCreditsBtn = document.getElementById('end-credits-btn');
  const endRoamBtn = document.getElementById('end-roam-btn');

  function updateObjective() {
    if (quest.step === QUEST_STEPS.PAPER_ROUND && paperRound) quest.paperText = paperRound.objective();
    const entry = OBJECTIVE_TEXT[quest.step];
    const text = typeof entry === 'function' ? entry(quest) : entry;
    objectiveHiEl.textContent = text.hi;
    objectiveEnEl.textContent = text.en;
    objectivePanel.classList.toggle('visible', quest.step !== QUEST_STEPS.ALL_COMPLETE);
    // Third errand — money is shown only while it's actually relevant (from Pitaji's
    // offer through the final end card), per this task's own instruction.
    const moneyVisible = [QUEST_STEPS.LOADING_WHEAT, QUEST_STEPS.WHEAT_DELIVERED, QUEST_STEPS.BOUGHT_GOODS].includes(quest.step);
    const pocketVisible = quest.step === QUEST_STEPS.FREE_ROAM;
    moneyPanel.classList.toggle('visible', moneyVisible || pocketVisible);
    if (moneyVisible) {
      moneyEnEl.textContent = `Money: ₹${quest.money}`;
      moneyHiEl.textContent = `पैसे: ₹${quest.money}`;
    } else if (pocketVisible) {
      moneyEnEl.textContent = `Pocket money: ₹${quest.pocket}`;
      moneyHiEl.textContent = `जेब खर्च: ₹${quest.pocket}`;
    }
    // Item 7 (save/continue) — every quest-step change (interactions.js's
    // onObjectiveChange) and both reset paths below call this, so a save is always in
    // sync with real progress without a separate save-trigger call anywhere else.
    // Gated on `started`: this function also runs once during initial setup, before
    // the title screen's Play/Continue choice is even made — saving there would
    // silently overwrite a real save with NOT_STARTED on every page load.
    if (started) saveGame({ questStep: quest.step, quality: currentQuality, roam: roamSnapshot() });
  }
  setVehicleProvider(() => (mountedVehicle ? (mountedVehicle.preset.kind === 'tractor' ? 'tractor' : 'bicycle') : onCycle ? 'bicycle' : 'walk'));
  setPositionProvider(() => { const o = mountedVehicle ? mountedVehicle.group.position : player.position; return { x: o.x, z: o.z, yaw: mountedVehicle && mountedVehicle.preset.kind === 'tractor' ? mountedVehicle.group.rotation.y : camRig.yaw }; }); // 6 Dec: a tractor ride saves the tractor's own heading
  setInterval(() => { if (started) saveGame({ questStep: quest.step, quality: currentQuality, roam: roamSnapshot() }); }, 15000); // 5 Dec: position is kept fresh between quest changes
  window.addEventListener('pagehide', () => { if (started) saveGame({ questStep: quest.step, quality: currentQuality, roam: roamSnapshot() }); });
  updateObjective();

  // Continue (item 7) — restores quest.step only; world/NPC positions reset to their
  // normal spawn, same as a fresh game (see docs/parked.md for why). The one exception
  // is the sister: HAVE_SISTER means she should already be following, so she's placed
  // beside the player's own spawn point rather than left waiting at the school.
  function continueFromSave(saved) {
    if (!saved || !Object.values(QUEST_STEPS).includes(saved.questStep)) return;
    quest.step = saved.questStep;
    const roam = saved.roam || {};
    // 14 Dec: errands are hidden for the release; an old errand save restarts at the paper round (free roam saves stay).
    if (!ERRANDS_ON && ![QUEST_STEPS.PAPER_ROUND, QUEST_STEPS.FREE_ROAM, QUEST_STEPS.ALL_COMPLETE].includes(quest.step)) quest.step = QUEST_STEPS.PAPER_ROUND;
    quest.paperNext = quest.step === QUEST_STEPS.PAPER_ROUND ? (roam.paperNext | 0) : 0;
    quest.storyDone = !!roam.storyDone || quest.step === QUEST_STEPS.ALL_COMPLETE || quest.step === QUEST_STEPS.FREE_ROAM;
    quest.paperDone = !!roam.paperDone;
    // 16 Dec: a save that finished the old errands but never the paper round starts the paper round (it went straight to free roam, with no papers)
    if (!ERRANDS_ON && quest.storyDone && !quest.paperDone) { quest.storyDone = false; quest.step = QUEST_STEPS.PAPER_ROUND; quest.paperNext = 0; }
    quest.pocket = roam.pocket || 0;
    quest.discovered = Array.isArray(roam.discovered) ? roam.discovered : [];
    quest.jobsDone = roam.jobsDone || {};
    quest.marbles = roam.marbles || 0;
    quest.kites = roam.kites || 0;
    quest.mangoVarieties = Array.isArray(roam.mangoVarieties) ? roam.mangoVarieties : [];
    quest.records = roam.records || {};
    if (quest.storyDone) {
      startFreeRoam(); // "Continue roaming" — the village is open, no main objective
      return;
    }
    if (quest.step === QUEST_STEPS.HAVE_SISTER) {
      sisterFollowing = true;
      sisterNpc.position.set(-48, 0, 23);
      sisterNpc.rotation.y = 0;
    }
    // Third errand — carried-sack meshes and the exact sack/money counts aren't part
    // of the save (same simplification as every other mid-errand position reset on
    // Continue, see the doc comment above this function's own earlier callers): if
    // resuming mid-errand-3, restart it cleanly from Pitaji's offer rather than
    // resuming with a count nothing on screen backs up.
    if ([QUEST_STEPS.LOADING_WHEAT, QUEST_STEPS.WHEAT_DELIVERED, QUEST_STEPS.BOUGHT_GOODS].includes(quest.step)) {
      quest.step = QUEST_STEPS.ERRAND2_COMPLETE;
    }
    if ([QUEST_STEPS.FINDING_POSTMAN, QUEST_STEPS.HAVE_LETTER].includes(quest.step)) {
      quest.step = QUEST_STEPS.ERRAND3_COMPLETE;
    }
    if ([QUEST_STEPS.GOING_TO_DARZI, QUEST_STEPS.HAVE_KURTA, QUEST_STEPS.KURTA_STOLEN, QUEST_STEPS.KURTA_RECOVERED].includes(quest.step)) {
      quest.step = QUEST_STEPS.ERRAND4_COMPLETE;
    }
    if ([QUEST_STEPS.GOING_TO_BAAGH, QUEST_STEPS.KNOCKING_MANGOES, QUEST_STEPS.MANGOES_LOADED].includes(quest.step)) {
      quest.step = QUEST_STEPS.ERRAND6_COMPLETE;
    }
    if (quest.step === QUEST_STEPS.GOING_TO_ROOF) {
      quest.step = QUEST_STEPS.ERRAND7_COMPLETE;
    }
    quest.sacksCollected = 0;
    quest.sacksDelivered = 0;
    quest.money = 0;
    quest.mangoesCollected = 0;
    updateObjective();
  }

  // Task 4/this task — errand 1 and errand 2's own completions aren't the end of the
  // game any more (the next errand unlocks from talking to Maa/Pitaji again), so
  // those cards show only "Continue" (dismiss, keep playing); only the truly final
  // card (all three errands done) offers Play again + Credits — see src/quest.js's
  // QUEST_STEPS doc comment.
  const MID_END_CARD_TEXT = {
    [QUEST_STEPS.ERRAND2_COMPLETE]: { en: 'Both errands are done. The afternoon is yours.', hi: 'दोनों काम हो गए। बाकी दोपहर तुम्हारी है।' },
    [QUEST_STEPS.ERRAND3_COMPLETE]: { en: "Enough for Dada's gift. One more thing to do.", hi: 'दादा के तोहफे के लिए काफी हो गया। एक काम और बाकी है।' },
    [QUEST_STEPS.ERRAND4_COMPLETE]: { en: "Bua's letter is home safe.", hi: 'बुआ की चिट्ठी घर पहुँच गई।' },
    [QUEST_STEPS.ERRAND6_COMPLETE]: { en: 'The kurta made it home — monkey and all.', hi: 'कुर्ता घर पहुँच गया — बंदर के साथ भी।' },
    [QUEST_STEPS.ERRAND7_COMPLETE]: { en: 'The trolley is full of mangoes.', hi: 'ट्रॉली आमों से भर गई।' },
  };

  // Side jobs (docs/MISSIONS_PLAN.md section 3) — built lazily, once, when free roam first starts.
  let sideJobs = null;
  let storyBeats = null; // built on the first frame of play (src/storyBeats.js), after every NPC and vehicle exists
  function ensureStoryBeats() {
    if (storyBeats || !createStoryBeats) return;
    storyBeats = createStoryBeats({
      scene, quest, dialogue, audio, freeRoam,
      getPlayerPos: () => (mountedVehicle ? mountedVehicle.group.position : player.position),
      getMounted: () => mountedVehicle,
      isOnCycle: () => onCycle && !mountedVehicle,
      buildNpc: (role, pos, rot, name) => buildCharacterNpc(role, pos, rot, name),
      refreshHud: updateObjective,
      npcs: { postman: postmanNpc },
      getTrolley: () => { const owner = vehicles.find((v) => v.trolley); return (owner && owner.trolley) || looseTrolley || null; },
    });
  }
  let modalFrozen = false;
  function setFrozen(frozen) {
    modalFrozen = frozen;
    paused = frozen || pauseMenu.isOpen();
    if (frozen) {
      if (!touch) document.exitPointerLock?.();
    } else if (!paused && !touch && started) {
      input.requestPointerLock();
    }
  }
  function ensureSideJobs() {
    if (sideJobs) return;
    if (!createSideJobs) { lateMods().then(ensureSideJobs); return; }
    sideJobs = createSideJobs({
      scene,
      quest,
      dialogue,
      audio,
      freeRoam,
      getPlayerPos: () => (mountedVehicle ? mountedVehicle.group.position : player.position),
      playerGroup: player,
      buildNpc: (role, pos, rot, name) => buildCharacterNpc(role, pos, rot, name),
      setFrozen,
      refreshHud: updateObjective,
      save: () => saveGame({ questStep: quest.step, quality: currentQuality, roam: roamSnapshot() }),
      vehicles,
      sackCarrier,
      hooks: interactionCtx.hooks,
      setMaaFollowing: (on) => {
        maaFollowing = on;
      },
      npcs: { maa: maaNpc, dadi: dadiNpc, postman: postmanNpc, halwai: halwaiNpc, pitaji: pitajiNpc, teacher: teacherNpc, child: childNpc, sister: sisterNpc },
      getMounted: () => mountedVehicle,
      otherVehicleBoxes,
      waypointLoop: createWaypointLoop,
      setJobWaypoint: (v) => {
        jobWaypoint = v;
      },
      followRoutine: createFollowRoutine,
      rebuildColliders: () => initStaticColliders(scene),
      getTrolley: () => {
        const owner = vehicles.find((v) => v.trolley);
        return (owner && owner.trolley) || looseTrolley || null;
      },
    });
  }

  // After the credits (docs/MISSIONS_PLAN.md section 2): the player wakes back in the village, no main objective, side jobs open.
  function startFreeRoam() {
    quest.step = QUEST_STEPS.FREE_ROAM;
    quest.storyDone = true;
    endingSceneActive = false; // the roof tableau is over: NPC routines run again
    endCard.classList.remove('visible');
    dadaNpc.position.set(DADA_POSITION.x, 0, DADA_POSITION.z);
    dadaNpc.rotation.y = DADA_YAW; // S7 WIRING (missions)
    dadiNpc.visible = false;
    sisterFollowing = false;
    sisterNpc.position.copy(SISTER_SCHOOL_POSITION);
    { const hp = houseAt(1.5, 4.5); player.position.set(hp.x, 0, hp.z); }
    ensureSideJobs(); // the ten side jobs, built the first time free roam starts (zero cost during the story)
    updateObjective();
    freeRoam.toast('The afternoon is yours. You are on your cycle: press C to get off or on.', 'दोपहर तुम्हारी है। साइकिल पर हो: C दबाकर उतरो या चढ़ो।', 6500);
  }

  function showEndCard(step) {
    const isFinal = step === QUEST_STEPS.ALL_COMPLETE;
    if (isFinal) quest.storyDone = true; // saved by updateObjective/onChange: the title offers "Continue roaming" even if the tab closes at the credits
    if (isFinal && quest.paperDone) {
      endEnEl.textContent = 'Every paper delivered, and Bua\'s letter is home. The village is yours.';
      endHiEl.textContent = 'सारे अख़बार पहुँच गए, और बुआ की चिट्ठी घर आ गई। अब गाँव तुम्हारा है।';
    } else if (isFinal) {
      endEnEl.textContent = 'All eight errands are done. Happy birthday, Dada.';
      endHiEl.textContent = 'आठों काम हो गए। जन्मदिन मुबारक हो, दादा।';
    } else if (MID_END_CARD_TEXT[step]) {
      endEnEl.textContent = MID_END_CARD_TEXT[step].en;
      endHiEl.textContent = MID_END_CARD_TEXT[step].hi;
    } else {
      endEnEl.textContent = 'The jalebi made it home.';
      endHiEl.textContent = 'जलेबी घर पहुँच गई!';
    }
    endContinueBtn.style.display = isFinal ? 'none' : 'flex';
    endRoamBtn.style.display = isFinal ? 'flex' : 'none';
    playAgainBtn.style.display = isFinal ? 'flex' : 'none';
    endCreditsBtn.style.display = isFinal ? 'flex' : 'none';
    endCard.classList.add('visible');
    endCard.style.pointerEvents = 'none'; setTimeout(() => { endCard.style.pointerEvents = ''; }, 600); // 17 Dec: on a phone held upright the tap that closes Maa's last line landed on "Continue roaming" underneath and skipped the card
    objectivePanel.classList.remove('visible');
  }

  // Free-roam side jobs can point the waypoint arrow at their current stop (src/jobs/milk.js etc.); null = none.
  let jobWaypoint = null;
  // Side job picked in the Tasks list (free roam): arrow and minimap star point at its place until the player arrives.
  let pinnedTask = null;
  function currentWaypointTarget() {
    if (jobWaypoint && quest.step === QUEST_STEPS.FREE_ROAM) return jobWaypoint;
    if (pinnedTask) {
      const pp = mountedVehicle ? mountedVehicle.group.position : player.position;
      if (quest.step !== QUEST_STEPS.FREE_ROAM || Math.hypot(pp.x - pinnedTask.x, pp.z - pinnedTask.z) < 6) pinnedTask = null;
      else return pinnedTask;
    }
    if (quest.step === QUEST_STEPS.PAPER_ROUND) return paperRound ? paperRound.target() : null;
    if (quest.step === QUEST_STEPS.NOT_STARTED) return MAA_POSITION;
    if (quest.step === QUEST_STEPS.HAVE_MONEY) return HALWAI_NPC_POSITION;
    if (quest.step === QUEST_STEPS.HAVE_JALEBI) return MAA_POSITION;
    if (quest.step === QUEST_STEPS.COMPLETE) return MAA_POSITION;
    if (quest.step === QUEST_STEPS.HAVE_TIFFIN) return TEACHER_POSITION;
    if (quest.step === QUEST_STEPS.HAVE_SISTER) return MAA_POSITION;
    if (quest.step === QUEST_STEPS.ERRAND2_COMPLETE) return PITAJI_POSITION;
    if (quest.step === QUEST_STEPS.LOADING_WHEAT) return quest.sacksCollected > quest.sacksDelivered ? KIRANA_POSITION : SACK_PILE_POSITION;
    if (quest.step === QUEST_STEPS.WHEAT_DELIVERED) return STORE_POS;
    if (quest.step === QUEST_STEPS.BOUGHT_GOODS) return PITAJI_POSITION;
    if (quest.step === QUEST_STEPS.ERRAND3_COMPLETE) return PITAJI_POSITION;
    if (quest.step === QUEST_STEPS.FINDING_POSTMAN) return postmanNpc.position;
    if (quest.step === QUEST_STEPS.HAVE_LETTER) return PITAJI_POSITION;
    if (quest.step === QUEST_STEPS.ERRAND4_COMPLETE) return MAA_POSITION;
    if (quest.step === QUEST_STEPS.GOING_TO_DARZI) return DARZI_POSITION;
    if (quest.step === QUEST_STEPS.HAVE_KURTA) return MAA_POSITION;
    if (quest.step === QUEST_STEPS.KURTA_STOLEN) return monkeyNpc.position;
    if (quest.step === QUEST_STEPS.KURTA_RECOVERED) return PITAJI_POSITION;
    if (quest.step === QUEST_STEPS.ERRAND6_COMPLETE) return PITAJI_POSITION;
    if (quest.step === QUEST_STEPS.GOING_TO_BAAGH) return BAAGH_POSITION;
    if (quest.step === QUEST_STEPS.KNOCKING_MANGOES) return BAAGH_POSITION;
    if (quest.step === QUEST_STEPS.MANGOES_LOADED) return PITAJI_POSITION;
    if (quest.step === QUEST_STEPS.ERRAND7_COMPLETE) return PITAJI_POSITION;
    if (quest.step === QUEST_STEPS.GOING_TO_ROOF) return HOUSE_CENTER;
    return null; // ALL_COMPLETE — all eight errands done, nowhere to point
  }

  // Shared by the end card's "Play again" button and the pause menu's "Restart
  // errand" button (task 2) — resets both errands at once (one continuous quest.step,
  // see src/quest.js), including the sister's following state/position (task 4).
  function restartErrand() {
    quest.step = ERRANDS_ON ? QUEST_STEPS.NOT_STARTED : QUEST_STEPS.PAPER_ROUND;
    quest.paperNext = 0; quest.paperDone = false;
    endingSceneActive = false;
    dadaNpc.position.set(DADA_POSITION.x, 0, DADA_POSITION.z);
    dadiNpc.visible = false;
    endCard.classList.remove('visible');
    sisterFollowing = false;
    sisterNpc.position.copy(SISTER_SCHOOL_POSITION);
    sisterNpc.rotation.y = 0;
    quest.sacksCollected = 0;
    quest.sacksDelivered = 0;
    quest.money = 0;
    sackCarrier.clearAll();
    updateObjective();
  }

  endContinueBtn.addEventListener('click', () => {
    endCard.classList.remove('visible');
    updateObjective();
  });
  playAgainBtn.addEventListener('click', restartErrand);
  endRoamBtn.addEventListener('click', startFreeRoam);

  // Credits (task 5) — reachable from the pause menu and shown after the final end
  // card. Doesn't need its own pause bookkeeping: opened from the pause menu, the
  // game is already frozen (paused === true); opened from the end card, the world
  // is already hidden behind it — either way credits.js's own overlay just needs to
  // render on top (index.html gives it the highest z-index of the three).
  const credits = setupCredits();
  function showCredits() {
    credits.open();
  }
  endCreditsBtn.addEventListener('click', showCredits);

  // Controls help — same reachable-from-title-and-pause requirement as the credits
  // screen, same two-trigger/one-overlay shape.
  const controlsHelp = setupControlsHelp();
  function showControlsHelp() {
    controlsHelp.open();
  }
  document.getElementById('start-controls-btn').addEventListener('pointerdown', showControlsHelp);
  // Title-screen Settings (quality + volume): the quality buttons inside it are wired by setupPauseMenu like the pause ones.
  const settingsOverlay = document.getElementById('settings-overlay');
  document.getElementById('start-settings-btn').addEventListener('pointerdown', () => settingsOverlay.classList.add('visible'));
  document.getElementById('settings-close-btn').addEventListener('pointerdown', () => settingsOverlay.classList.remove('visible'));

  // Shared context passed to every interaction point's label()/available()/onInteract().
  const interactionCtx = {
    audio,
    dialogue,
    quest,
    hooks: {}, // free-roam side jobs plug in here (src/sideJobs.js)
    onObjectiveChange: updateObjective,
    onErrandComplete: showEndCard,
    onSisterCollected: () => {
      sisterFollowing = true;
    },
    onPumpWater: () => flashWaterMesh(pumpWaterMesh),
    onWaterTulsi: () => flashWaterMesh(tulsiWaterMesh),
    onKurtaRecovered: () => {
      monkeyNpc.visible = false;
      monkeyChaseUpdate = null;
    },
    // M8 (docs/STORY.md) — called the moment the player reaches the roof, before the
    // closing dialogue plays, so the family is already gathered when it starts.
    // Freezes every ambient NPC routine (see endingSceneActive below) and moves the
    // already-built family NPCs onto the real roof deck (HOUSE_BLOCK's own footprint,
    // HOUSE_ROOF_Y) — nothing new built, the game is ending, their normal routines
    // no longer matter.
    onReachRoofEnding: () => {
      endingSceneActive = true;
      { const rp = houseXZ(HOUSE_CENTER.x, HOUSE_BLOCK.cz - 1); dadaNpc.position.set(rp.x, HOUSE_ROOF_Y, rp.z); }
      dadaNpc.rotation.y = spot('house_yaw', Math.PI * 0.75); // S7 WIRING (missions)
      { const rp = houseXZ(HOUSE_CENTER.x - 1.5, HOUSE_BLOCK.cz + 0.5); maaNpc.position.set(rp.x, HOUSE_ROOF_Y, rp.z); }
      maaNpc.rotation.y = spot('house_yaw', Math.PI * 0.6); // S7 WIRING (missions)
      { const rp = houseXZ(HOUSE_CENTER.x + 1.5, HOUSE_BLOCK.cz - 0.5); pitajiNpc.position.set(rp.x, HOUSE_ROOF_Y, rp.z); }
      pitajiNpc.rotation.y = spot('house_yaw', Math.PI * 1.1); // S7 WIRING (missions)
      { const rp = houseXZ(HOUSE_CENTER.x + 1, HOUSE_BLOCK.cz - 2.5); sisterNpc.position.set(rp.x, HOUSE_ROOF_Y, rp.z); }
      sisterNpc.rotation.y = spot('house_yaw', Math.PI * 1.3); // S7 WIRING (missions)
      { const rp = houseXZ(HOUSE_CENTER.x - 1, HOUSE_BLOCK.cz - 2); dadiNpc.position.set(rp.x, HOUSE_ROOF_Y, rp.z); }
      dadiNpc.rotation.y = spot('house_yaw', Math.PI * 0.9); // S7 WIRING (missions)
      dadiNpc.visible = true;
    },
    tractor: tractorForShadows, // third errand — isTrolleyNearby() reads this live, see src/wheatErrand.js
    sackCarrier,
  };
  createInteractionsExtra(scene, interactionCtx); // temple bell, chai, radio, notice board, kite (src/interactionsExtra.js)
  createInteractionsVillage(scene, interactionCtx); // jhoola, gaushala cow (src/interactionsVillage.js)
  createNostalgiaDiscoveries(); createWallStories(); createOddityDiscoveries(); // vocab s11-s13 discoveries, interactions only, 0 draw calls (src/nostalgiaDiscoveries.js, wallStories.js, oddityDiscoveries.js)

  // Bugfix (real playtest bug, reproduced with real keyboard input — player walked
  // straight through the trolley, and the trolley drove through buildings): this
  // used to only ever push `vehicleFootprintBox(v)` for v in the `vehicles` array
  // (bike/tractor/cart) — the trolley is tracked separately (tractor.trolley /
  // looseTrolley below, never a member of `vehicles`), so it had NO box here at
  // all, for ANY caller (the player's own resolveMove, every other vehicle's,
  // and — see src/npcRoutines.js's getExtraBoxes — every NPC's). Nothing in the
  // game could ever have detected a collision with it, attached or detached,
  // regardless of how solid its own wall-vs-trolley resolve (resolveTowedMove,
  // below) already was. Now always includes the trolley's real oriented
  // footprint (orientedFootprintBox — exact, not vehicleFootprintBox's
  // circumscribed-circle approximation), excluded only for the one tractor
  // currently towing it (so its own tow-resolve isn't handed a box of itself).
  function otherVehicleBoxes(excludeVehicle) {
    const boxes = [];
    for (const v of vehicles) {
      if (v !== excludeVehicle) boxes.push(...vehicleSolidBoxes(v));
    }
    const owningTractor = vehicles.find((v) => v.trolley);
    const trolley = (owningTractor && owningTractor.trolley) || looseTrolley;
    if (trolley && excludeVehicle !== owningTractor) {
      boxes.push(orientedFootprintBox(trolley.group.position.x, trolley.group.position.z, trolley.group.rotation.y, TROLLEY_HALF_WIDTH, TROLLEY_HALF_LENGTH));
    }
    return boxes;
  }

  // 5 Dec (L5): a PLAYER-driven vehicle also treats raised no-vehicle zones it cannot climb (chowk island, otlas, steps) as solid
  // (src/noVehicle.js via src/playerVehicleGuard.js). NPC traffic has its own lanes and is untouched.
  const VEH_CLASS = { bike: 'motor', tractor: 'tractor', cart: 'cart' };
  function drivenBoxes(vehicle) {
    const p = vehicle.preset, r = Math.hypot(p.body.w, p.body.d) / 2 + (p.assembly ? p.assembly.hd : 0) + (vehicle.trolley && vehicle.trolley.attached ? 5 : 0);
    return otherVehicleBoxes(vehicle).concat(zoneBoxes(vehicle.group.position.x, vehicle.group.position.z, r, STEP_LIMIT[VEH_CLASS[p.kind]] ?? STEP_LIMIT.cart));
  }

  // Bike: a circle. Bullock cart: its whole assembly (platform + bullocks) as an oriented rect about the assembly
  // centre, so the bullocks stop at walls too, and re-resolved after the move because turning swings the nose.
  function moveSmallVehicle(vehicle, dx, dz, extraBoxes = null) {
    const p = vehicle.preset;
    if (!p.assembly) {
      resolveMove(vehicle.group.position, dx, dz, Math.hypot(p.body.w, p.body.d) / 2, extraBoxes || otherVehicleBoxes(vehicle));
      return;
    }
    const yaw = vehicle.group.rotation.y;
    const ox = p.assembly.cz * Math.sin(yaw), oz = p.assembly.cz * Math.cos(yaw);
    const centre = { x: vehicle.group.position.x + ox, z: vehicle.group.position.z + oz };
    const boxes = extraBoxes || otherVehicleBoxes(vehicle);
    resolveOrientedMove(centre, yaw, dx, dz, p.assembly.hw, p.assembly.hd, boxes);
    resolveOrientedCollisions(centre, yaw, p.assembly.hw, p.assembly.hd, boxes);
    vehicle.group.position.x = centre.x - ox;
    vehicle.group.position.z = centre.z - oz;
  }

  // The ONE on-foot movement step: the real per-frame loop and tools/collision-test.js
  // (via window.__dopahar.stepPlayerMove) both call this, so the test drives the code that ships.
  function movePlayerBy(dx, dz) {
    resolveMove(player.position, dx, dz, PLAYER_COLLISION_RADIUS, otherVehicleBoxes(null));
    player.position.x = THREE.MathUtils.clamp(player.position.x, -GROUND_HALF_EXTENT, GROUND_HALF_X);
    player.position.z = THREE.MathUtils.clamp(player.position.z, -GROUND_HALF_Z, GROUND_HALF_Z);
    player.position.y = groundHeightAt(player.position.x, player.position.z, player.position.y);
  }

  // 6 Dec: the oriented body a player vehicle presents to people / animals / other vehicles: centre, yaw, half width, half length.
  // Cart = its whole assembly (platform + bullocks); bike / tractor = the body box at the group position.
  function hardBodyOf(v) {
    const p = v.preset, yaw = v.group.rotation.y;
    if (p.assembly) return { cx: v.group.position.x + p.assembly.cz * Math.sin(yaw), cz: v.group.position.z + p.assembly.cz * Math.cos(yaw), yaw, hw: p.assembly.hw, hl: p.assembly.hd };
    return { cx: v.group.position.x, cz: v.group.position.z, yaw, hw: p.body.w / 2, hl: p.body.d / 2 };
  }

  // 6 Dec: the contact limit for every player vehicle. Pushes the box centre `pos` out of every person / animal / other vehicle along the
  // contact normal (a glancing touch slides, a head-on one stops), re-applies the walls, and if that squeezed it back INTO something worse than
  // where it started, puts it back at (bx, bz). Returns true if the position was changed.
  const hardObstBuf = [];
  function hardKeepOut(pos, yaw, hw, hl, obst, wallBoxes, bx, bz) { return keepOut(pos, yaw, hw, hl, obst, (q) => resolveOrientedCollisions(q, yaw, hw, hl, wallBoxes), bx, bz); }

  // 7 Dec: never-stuck assist (src/vehicleEscape.js). escClear = worst clearance of the body (and the towed trolley) at a trial pose against
  // the real walls, raised zones + other vehicles (escBx) and people / animals (escObst); set per call, functions made once (no per-frame closures).
  const escS = { x: 0, z: 0, yaw: 0, speed: 0, esc: null }, escCyc = { x: 0, z: 0, yaw: 0, speed: 0, esc: null }, escTp = { x: 0, z: 0, yaw: 0 };
  let escHw = 0, escHl = 0, escBx = null, escObst = null, escTrolley = null, escLimit = 0;
  function escClear(x, z, yaw) {
    let w = Math.min(orientedBoxWorstClearance(x, z, yaw, escHw, escHl, staticBoxesNear(x, z, escHl + 1)), orientedBoxWorstClearance(x, z, yaw, escHw, escHl, escBx), -overlapDepth(x, z, yaw, escHw, escHl, escObst, 0));
    if (escTrolley) {
      const t = trolleyPoseFor(x, z, yaw, escTrolley.yaw, TRACTOR_HITCH_Z, TROLLEY_HITCH_LOCAL_Z, escTp);
      w = Math.min(w, orientedBoxWorstClearance(t.x, t.z, t.yaw, TROLLEY_HALF_WIDTH, TROLLEY_HALF_LENGTH, staticBoxesNear(t.x, t.z, TROLLEY_HALF_LENGTH + 1)), orientedBoxWorstClearance(t.x, t.z, t.yaw, TROLLEY_HALF_WIDTH, TROLLEY_HALF_LENGTH, escBx), -overlapDepth(t.x, t.z, t.yaw, TROLLEY_HALF_WIDTH, TROLLEY_HALF_LENGTH, escObst, 0));
    }
    return w;
  }
  const escRise = (x0, z0, x1, z1) => riseBlocked(groundHeightAt(x0, z0, 0), groundHeightAt(x1, z1, 0), Math.hypot(x1 - x0, z1 - z0), escLimit, x1, z1);
  function escWalls(x, z, yaw) { // walls only: an escape may never trade an otla overlap for a corner in a wall
    let w = orientedBoxWorstClearance(x, z, yaw, escHw, escHl, staticBoxesNear(x, z, escHl + 1));
    if (escTrolley) { const t = trolleyPoseFor(x, z, yaw, escTrolley.yaw, TRACTOR_HITCH_Z, TROLLEY_HITCH_LOCAL_Z, escTp); w = Math.min(w, orientedBoxWorstClearance(t.x, t.z, t.yaw, TROLLEY_HALF_WIDTH, TROLLEY_HALF_LENGTH, staticBoxesNear(t.x, t.z, TROLLEY_HALF_LENGTH + 1))); }
    return w;
  }
  const ESC_TRACTOR = { creep: 0.8, turn: 0.45, len: 1.75, wallsFn: escWalls }, ESC_CYCLE = { creep: 0.8, turn: 1.0, len: 0.9, wallsFn: escWalls };
  const tractorFeel = createGroundFeel({ amp: 0.03, wheelbase: 2.2, track: 1.6 }); // 7 Dec: src/groundFeel.js

  // The ONE cycle step (docs/PARALLEL.md C, 10 Nov): the per-frame loop and tools/cycle-course.mjs (window.__dopahar.stepCycle)
  // both call this. pedal: W/stick forward (+1) .. S/stick back (-1); steer: D/stick right = +1. Never stuck: A/D turn the cycle
  // at a standstill, S at a standstill walks it backwards, a head-on wall bounces it back a little, a glancing wall slides it along.
  function stepCycle(dt, pedal, steerIn, sprint) {
    const r = { wall: null }, cycleSpeed0 = cycleSpeed; // 6 Dec: last frame's speed, the base of the hard limiter's emergency decel
    // Speed (signed: negative = walked backwards).
    if (pedal > 0.1) {
      const top = (sprint ? CYCLE_SPRINT_SPEED : CYCLE_TOP_SPEED) * Math.min(1, pedal) * (playerCycle.speedScale || 1); // 4 Dec: up to 12% slower on rough ground (src/cycleRoughness.js), 1 on tarmac
      if (cycleSpeed < top) cycleSpeed = Math.min(top, cycleSpeed + (cycleSpeed < 0 ? CYCLE_BRAKE : cycleAccelAt(cycleSpeed)) * dt);
      else cycleSpeed = Math.max(top, cycleSpeed - CYCLE_COAST * 2 * dt); // letting go of Shift eases back to cruising speed
    } else if (pedal < -0.1) {
      if (cycleSpeed > 0) cycleSpeed = Math.max(0, cycleSpeed - CYCLE_BRAKE * dt); // S brakes; once stopped it walks the cycle back
      else cycleSpeed = Math.max(-CYCLE_REVERSE * Math.min(1, -pedal), cycleSpeed - (CYCLE_REVERSE / 0.4) * dt);
    } else if (cycleSpeed > 0) cycleSpeed = Math.max(0, cycleSpeed - CYCLE_COAST * dt);
    else cycleSpeed = Math.min(0, cycleSpeed + 3 * dt);
    if (Math.abs(cycleSpeed) > 0.3) cycleLookedAtRest = false;
    // 6 Dec: people, animals and other vehicles are HARD for the cycle (src/playerVehicleGuard.js): a braking curve (HARD.DECEL) plans a stop
    // HARD.GAP short of anything in the path, a sudden step-out is limited by HARD.EMERGENCY, and the push-out below leaves no overlap.
    // Reversing is its own direction (only what is behind is considered), so it can always back away.
    const hardObst = collectObstacles(player.position.x, player.position.z, 14, roaming ? roaming.active : null, hardObstBuf);
    { const mag0 = Math.abs(cycleSpeed), ns = limitSpeed(cycleSpeed, dt, player.position.x, player.position.z, cycleHeading, CYCLE_HALF_L, CYCLE_HALF_W, hardObst, cycleSpeed0);
      if (ns !== cycleSpeed) {
        cycleSpeed = ns;
        if (hardLimitInfo().id !== null && hardLimitInfo().gap < 8) agents.markYield(hardLimitInfo().id); // the walker / animal may walk on: the cycle is stopping for it
        if (mag0 > SOFT.SPEED && Math.abs(ns) < mag0 - 0.5) {
          const t = performance.now();
          if (t - cycleSoftBellAt > 3000) { cycleSoftBellAt = t; try { playerCycle.ringBell(audio); } catch (e) { /* sound never breaks riding */ } }
        }
      } }

    // Handlebar: eases to the key's angle (0.12 s) or back to centre (0.2 s); its limit shrinks with speed.
    const barMax = Math.atan(CYCLE_WHEELBASE / cycleTurnRadius(cycleSpeed));
    const barWant = THREE.MathUtils.clamp(steerIn, -1, 1) * barMax;
    const turningIn = Math.abs(barWant) > 1e-3 && (Math.sign(barWant) === Math.sign(cycleBar) || Math.abs(cycleBar) < 1e-3) && Math.abs(barWant) >= Math.abs(cycleBar);
    cycleBar += (barWant - cycleBar) * (1 - Math.exp(-3 * dt / (turningIn ? CYCLE_BAR_IN : CYCLE_BAR_OUT)));
    cycleBar = THREE.MathUtils.clamp(cycleBar, -barMax, barMax);

    // Yaw: the bicycle model, plus walking it round by hand when (nearly) stopped.
    const push = Math.max(0, 1 - Math.abs(cycleSpeed) / 1.2);
    cycleYawRate = (cycleSpeed / CYCLE_WHEELBASE) * Math.tan(cycleBar) + push * CYCLE_PUSH_TURN * (cycleBar / barMax);
    if (pedal > 0.1 && Math.abs(cycleSpeed) < 0.3 && Math.abs(steerIn) < 0.1 && cycleLookedAtRest) {
      // pulling away after looking round at rest: the bike points where the camera looks
      const want = camRig.yaw + Math.PI;
      cycleHeading += Math.atan2(Math.sin(want - cycleHeading), Math.cos(want - cycleHeading)) * (1 - Math.exp(-12 * dt));
    }
    const dYaw = -cycleYawRate * dt;
    cycleHeading += dYaw;
    const boxes = otherVehicleBoxes(null).concat(zoneBoxes(player.position.x, player.position.z, CYCLE_HALF_L, STEP_LIMIT.cycle)); // 5 Dec (L5): + raised zones
    if (Math.abs(dYaw) > 1e-6) { resolveOrientedCollisions(player.position, cycleHeading, CYCLE_HALF_W, CYCLE_HALF_L, boxes); hardKeepOut(player.position, cycleHeading, CYCLE_HALF_W, CYCLE_HALF_L, hardObst, boxes, player.position.x, player.position.z); } // turning on the spot near a wall pushes it clear, never into it (6 Dec: nor into a person / animal / vehicle)

    const sx = Math.sin(cycleHeading), cz = Math.cos(cycleHeading);
    const want = cycleSpeed * dt;
    if (Math.abs(want) > 1e-6) {
      const bx = player.position.x, bz = player.position.z;
      resolveOrientedMove(player.position, cycleHeading, sx * want, cz * want, CYCLE_HALF_W, CYCLE_HALF_L, boxes);
      if (((player.position.x - bx) * sx + (player.position.z - bz) * cz) / want < 0.95) {
        // Blocked: the box resolver pushes along the shallowest axis, which for a corner touching a wall can be the cycle's own
        // length axis (straight back), so a glancing hit used to stop it dead. Try the step's two world-axis parts too and keep
        // whichever gets furthest along the heading: against the village's axis-aligned walls that is the slide along the face.
        let best = { x: player.position.x, z: player.position.z }, bestP = (best.x - bx) * sx + (best.z - bz) * cz;
        for (const [ax, az] of [[sx * want, 0], [0, cz * want]]) {
          if (Math.abs(ax) + Math.abs(az) < 1e-6) continue;
          const p = { x: bx, z: bz };
          resolveOrientedMove(p, cycleHeading, ax, az, CYCLE_HALF_W, CYCLE_HALF_L, boxes);
          const prog = (p.x - bx) * sx + (p.z - bz) * cz;
          if (prog * Math.sign(want) > bestP * Math.sign(want) + 1e-5) { best = p; bestP = prog; }
        }
        player.position.x = best.x; player.position.z = best.z;
      }
      player.position.x = THREE.MathUtils.clamp(player.position.x, -GROUND_HALF_EXTENT, GROUND_HALF_X);
      player.position.z = THREE.MathUtils.clamp(player.position.z, -GROUND_HALF_Z, GROUND_HALF_Z);
      // 5 Dec (L5) rise guard: never pop up a kerb / plinth the zones missed. Keep whichever world-axis part of the step stays low
      // (the slide), else stay put (reads as head-on below: a small bounce). Rolling off raised ground is always allowed.
      const y0 = groundHeightAt(bx, bz, player.position.y);
      const stepUp = (x, z) => riseBlocked(y0, groundHeightAt(x, z, player.position.y), Math.hypot(x - bx, z - bz), STEP_LIMIT.cycle, x, z);
      if (stepUp(player.position.x, player.position.z)) {
        const tx = player.position.x, tz = player.position.z;
        if (!stepUp(tx, bz) && Math.abs(tx - bx) > 1e-5) { player.position.x = tx; player.position.z = bz; }
        else if (!stepUp(bx, tz) && Math.abs(tz - bz) > 1e-5) { player.position.x = bx; player.position.z = tz; }
        else { player.position.x = bx; player.position.z = bz; }
        resolveOrientedCollisions(player.position, cycleHeading, CYCLE_HALF_W, CYCLE_HALF_L, boxes);
      }
      hardKeepOut(player.position, cycleHeading, CYCLE_HALF_W, CYCLE_HALF_L, hardObst, boxes, bx, bz); // 6 Dec: contact limit, slides along the body, never inside it
      const mx = player.position.x - bx, mz = player.position.z - bz;
      const along = (mx * sx + mz * cz) / want; // fraction of the intended step made along the heading (either direction)
      if (along < 0.995) {
        if (along < 0.35 && (cycleSpeed > 1.2 || along < 0.1)) { // Q1 (7 Dec): slow + still sliding (along >= 0.1) = scrape along it (glancing below), never a creep at 0
          // head-on: a small bounce back (never a dead stop that holding W re-sticks), a soft thud
          r.wall = 'head-on';
          if (cycleSpeed > 1.2) {
            const now = performance.now();
            if (now - cycleThudAt > 400) { cycleThudAt = now; try { if (audio.started) audio.playThump?.(Math.min(0.5, cycleSpeed * 0.06), 75); } catch (e) { /* sound never breaks riding */ } }
            cycleSpeed = -Math.min(1.4, 0.18 * cycleSpeed);
            cycleWallHits++;
          } else cycleSpeed = 0;
        } else {
          // glancing: slides along the wall, loses a little speed, and the heading swings onto the slide line
          r.wall = 'glancing';
          cycleSpeed -= cycleSpeed * (1 - along) * 1.5 * dt;
          if (cycleSpeed > 0 && mx * mx + mz * mz > 1e-8) {
            const slide = Math.atan2(mx, mz);
            // 7 Dec: the swing is capped per frame and re-resolved, and undone if it would still leave a corner in a wall (it dipped 3.5-7 cm
            // at 10-15 fps: tools/bazaar-stuck-sweep.mjs)
            const h0 = cycleHeading, sx0 = player.position.x, sz0 = player.position.z;
            cycleHeading += THREE.MathUtils.clamp(Math.atan2(Math.sin(slide - cycleHeading), Math.cos(slide - cycleHeading)) * (1 - Math.exp(-8 * dt)), -0.12, 0.12);
            resolveOrientedCollisions(player.position, cycleHeading, CYCLE_HALF_W, CYCLE_HALF_L, boxes);
            if (orientedBoxWorstClearance(player.position.x, player.position.z, cycleHeading, CYCLE_HALF_W, CYCLE_HALF_L, staticBoxesNear(player.position.x, player.position.z, 2)) < -0.01) { cycleHeading = h0; player.position.x = sx0; player.position.z = sz0; }
          }
        }
      }
    }
    { // 7 Dec: never stuck. Held input + no progress -> bounded creeps (turn / slide / reverse) that never go deeper; overlapping -> eased out
      escHw = CYCLE_HALF_W; escHl = CYCLE_HALF_L; escBx = boxes; escObst = hardObst; escTrolley = null; escLimit = STEP_LIMIT.cycle;
      escCyc.x = player.position.x; escCyc.z = player.position.z; escCyc.yaw = cycleHeading + Math.PI; // the helper's forward is (-sin, -cos)
      if (escapeStuck(escCyc, dt, pedal, steerIn, escClear, ESC_CYCLE, escRise)) { player.position.x = escCyc.x; player.position.z = escCyc.z; cycleHeading = escCyc.yaw - Math.PI; cycleSpeed = 0; r.escape = true; }
    }
    player.position.y = groundHeightAt(player.position.x, player.position.z, player.position.y);
    r.x = player.position.x; r.z = player.position.z; r.speed = cycleSpeed; r.heading = cycleHeading; r.bar = cycleBar; r.yawRate = cycleYawRate;
    return r;
  }

  // Item 4 (real playtest regression) — a permanent dev-mode guard, not a one-off
  // test: every frame, checks whether any vehicle, the trolley, or the player is
  // actually overlapping a real wall (STATIC_COLLIDERS, derived from real wall
  // geometry — see src/collision.js) and logs it, with position/yaw and the
  // offending box, instead of this only being caught by a human noticing a
  // screenshot. resolveMove()/resolveCollisions() are supposed to make this
  // impossible; if this ever fires, that guarantee has broken again. Dev-mode
  // only (isDevMode()) — cheap SAT checks against ~59 boxes, not something to run
  // for every real player.
  let devPenTick = 0;
  function devCheckPenetration() {
    for (const v of vehicles) {
      const p = v.preset;
      let hit;
      if (p.kind === 'tractor') {
        hit = orientedBoxOverlapsAnyBox(v.group.position, v.group.rotation.y, p.body.w / 2, p.body.d / 2, STATIC_COLLIDERS);
        if (hit) console.warn(`[collision guard] ${v.group.name} overlaps a wall: pos=(${v.group.position.x.toFixed(2)},${v.group.position.z.toFixed(2)}) yaw=${v.group.rotation.y.toFixed(2)} box=X[${hit.minX.toFixed(2)},${hit.maxX.toFixed(2)}] Z[${hit.minZ.toFixed(2)},${hit.maxZ.toFixed(2)}]`);
        if (v.trolley && v.trolley.attached) {
          const t = v.trolley;
          const thit = orientedBoxOverlapsAnyBox(t.group.position, t.group.rotation.y, TROLLEY_HALF_WIDTH, TROLLEY_HALF_LENGTH, STATIC_COLLIDERS);
          if (thit) console.warn(`[collision guard] trolley overlaps a wall: pos=(${t.group.position.x.toFixed(2)},${t.group.position.z.toFixed(2)}) yaw=${t.group.rotation.y.toFixed(2)} box=X[${thit.minX.toFixed(2)},${thit.maxX.toFixed(2)}] Z[${thit.minZ.toFixed(2)},${thit.maxZ.toFixed(2)}]`);
        }
      } else {
        const radius = Math.hypot(p.body.w, p.body.d) / 2;
        hit = orientedBoxOverlapsAnyBox(v.group.position, 0, radius, radius, STATIC_COLLIDERS); // circle ~= axis-aligned square of the same radius, close enough for a diagnostic
        if (hit) console.warn(`[collision guard] ${v.group.name} overlaps a wall: pos=(${v.group.position.x.toFixed(2)},${v.group.position.z.toFixed(2)}) box=X[${hit.minX.toFixed(2)},${hit.maxX.toFixed(2)}] Z[${hit.minZ.toFixed(2)},${hit.maxZ.toFixed(2)}]`);
      }
    }
    if (looseTrolley) {
      const hit = orientedBoxOverlapsAnyBox(looseTrolley.group.position, looseTrolley.group.rotation.y, TROLLEY_HALF_WIDTH, TROLLEY_HALF_LENGTH, STATIC_COLLIDERS);
      if (hit) console.warn(`[collision guard] detached trolley overlaps a wall: pos=(${looseTrolley.group.position.x.toFixed(2)},${looseTrolley.group.position.z.toFixed(2)}) box=X[${hit.minX.toFixed(2)},${hit.maxX.toFixed(2)}] Z[${hit.minZ.toFixed(2)},${hit.maxZ.toFixed(2)}]`);
    }
    const playerHit = orientedBoxOverlapsAnyBox(player.position, 0, PLAYER_COLLISION_RADIUS, PLAYER_COLLISION_RADIUS, STATIC_COLLIDERS);
    if (playerHit) console.warn(`[collision guard] player overlaps a wall: pos=(${player.position.x.toFixed(2)},${player.position.z.toFixed(2)}) box=X[${playerHit.minX.toFixed(2)},${playerHit.maxX.toFixed(2)}] Z[${playerHit.minZ.toFixed(2)},${playerHit.maxZ.toFixed(2)}]`);

    // World-validator check 1's live counterpart — named NPCs and the
    // bazaar_life instanced villagers were the only "no wall overlap" gap
    // this per-frame guard had (it only ever covered vehicles/trolley/
    // player): a real NPC-overlapping-a-wall bug (a bazaar shopkeeper inside
    // a relocated building's collider) shipped once and was only caught by
    // tools/world-validator.js, not by playing the game with devtools open.
    // Same radii as that check (src/npc.js's NPC_HEIGHT/2 doesn't apply
    // here; these are the same real-world NPC footprint radii), console.warn
    // only — cheap circle-vs-box distance checks, not a frame-budget
    // concern at this NPC/instance count.
    for (const npc of [maaNpc, halwaiNpc, dadaNpc, childNpc, teacherNpc, sisterNpc, pitajiNpc, postmanNpc]) {
      const clearance = minSignedDistanceToColliders({ x: npc.position.x, z: npc.position.z }, 0.33, STATIC_COLLIDERS);
      if (clearance < 0) console.warn(`[collision guard] ${npc.name} overlaps a wall: pos=(${npc.position.x.toFixed(2)},${npc.position.z.toFixed(2)}) clearance=${clearance.toFixed(2)}`);
    }
    // Animals are stationary herds/packs (no routines), so a placement inside a wall or trunk is the
    // only way one can penetrate. Only meshes still attached to the scene (zone built) are checked.
    const offender = (x, z, r, list) => { const b = list.find((c) => x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r); return b ? ` box=X[${b.minX.toFixed(2)},${b.maxX.toFixed(2)}] Z[${b.minZ.toFixed(2)},${b.maxZ.toFixed(2)}]` : ''; };
    const nonAnimalColliders = STATIC_COLLIDERS.filter((b) => !b.animalBox); // an animal's own box is not a wall
    for (const a of ANIMAL_MESHES) {
      if (!a.mesh.parent) continue;
      a.placements.forEach((pl, i) => {
        const clearance = minSignedDistanceToColliders({ x: pl.x, z: pl.z }, a.radius, nonAnimalColliders);
        if (clearance < 0) console.warn(`[collision guard] ${a.mesh.name}[${i}] overlaps a wall: pos=(${pl.x.toFixed(2)},${pl.z.toFixed(2)}) clearance=${clearance.toFixed(2)}${offender(pl.x, pl.z, a.radius, nonAnimalColliders)}`);
      });
    }
    const _m = new THREE.Matrix4();
    for (let i = 0; i < bazaarLife.mesh.count - 1; i++) { // last instance sits on the tea-stall bench: overlapping it is intended
      bazaarLife.mesh.getMatrixAt(i, _m);
      const x = _m.elements[12], z = _m.elements[14];
      const clearance = minSignedDistanceToColliders({ x, z }, 0.32, STATIC_COLLIDERS);
      if (clearance < 0) console.warn(`[collision guard] bazaar_life[${i}] overlaps a wall: pos=(${x.toFixed(2)},${z.toFixed(2)}) clearance=${clearance.toFixed(2)}${offender(x, z, 0.32, STATIC_COLLIDERS)}`);
    }
    // The cyclist-chasing dog (src/cyclistEvents.js) and the road-crossing goat herd + goatherd
    // (src/roadEvents.js) are the two animal ROUTINES that actually move (BACKLOG A0's "extend
    // devCheckPenetration to cover NPCs and animals, not just vehicles" named these as the gap left
    // by the comment above: it covers only the stationary herds). Both already route every step
    // through resolveMove() (handoff 23 Nov entries 16/17), so this is a regression guard against a
    // future change reintroducing a raw position write, not an expected-to-fire check today.
    const ce = window.__cyclistEvents, dog = ce && ce.dog;
    if (dog && dog.state !== 'sleep') {
      const clearance = minSignedDistanceToColliders({ x: dog.x, z: dog.z }, DOG_FOOTPRINT_RADIUS, STATIC_COLLIDERS);
      if (clearance < 0) console.warn(`[collision guard] cyclist_events_dog overlaps a wall: pos=(${dog.x.toFixed(2)},${dog.z.toFixed(2)}) clearance=${clearance.toFixed(2)}${offender(dog.x, dog.z, DOG_FOOTPRINT_RADIUS, STATIC_COLLIDERS)}`);
    }
    const re = window.__roadEvents, herd = re && re.herd, herder = re && re.crossing && re.crossing.herder;
    if (herd) herd.forEach((g, i) => {
      const clearance = minSignedDistanceToColliders({ x: g.x, z: g.z }, GOAT_FOOTPRINT_RADIUS, STATIC_COLLIDERS);
      if (clearance < 0) console.warn(`[collision guard] goat_herd[${i}] overlaps a wall: pos=(${g.x.toFixed(2)},${g.z.toFixed(2)}) clearance=${clearance.toFixed(2)}${offender(g.x, g.z, GOAT_FOOTPRINT_RADIUS, STATIC_COLLIDERS)}`);
    });
    if (herder) {
      const clearance = minSignedDistanceToColliders({ x: herder.x, z: herder.z }, HERDER_FOOTPRINT_RADIUS, STATIC_COLLIDERS);
      if (clearance < 0) console.warn(`[collision guard] goatherd overlaps a wall: pos=(${herder.x.toFixed(2)},${herder.z.toFixed(2)}) clearance=${clearance.toFixed(2)}${offender(herder.x, herder.z, HERDER_FOOTPRINT_RADIUS, STATIC_COLLIDERS)}`);
    }
  }

  // Item 3 (house interior) — the only place the player's Y ever changes: the game
  // otherwise has no vertical movement/gravity at all (every other surface is y=0).
  // The staircase ramps smoothly from ground to roof height by Z position; the roof
  // itself only "catches" the player if they're already most of the way up (arrived
  // via the stairs) — without that check, just walking around *underneath* the roof,
  // inside the ground-floor rooms (same X/Z footprint, different Y), would wrongly
  // teleport them up to it.
  function groundHeightAt(wx, wz, currentY) {
    const { x, z } = houseInverseXZ(wx, wz); // stairs and roof are built square: test in the house's own frame (map turn 5 deg)
    const s = HOUSE_STAIRS;
    const halfW = s.width / 2;
    const zMin = Math.min(s.zStart, s.zEnd);
    const zMax = Math.max(s.zStart, s.zEnd);
    if (x > s.x - halfW && x < s.x + halfW && z >= zMin && z <= zMax) {
      const t = (s.zStart - z) / (s.zStart - s.zEnd);
      return THREE.MathUtils.clamp(t, 0, 1) * s.yTop;
    }
    const roofHalfW = HOUSE_BLOCK.w / 2 + 0.3;
    const roofHalfD = HOUSE_BLOCK.d / 2 + 0.3;
    // West edge extended to include the staircase's own top landing (s.x sits
    // outside the roof's own footprint, west of the wall it climbs) — without this,
    // stepping off the top step landed just outside "on the roof" and fell straight
    // back to y=0 (found by actually walking the stairs end to end, not by
    // inspection — see docs/parked.md).
    const roofMinX = Math.min(HOUSE_BLOCK.cx - roofHalfW, s.x - halfW);
    const onRoofFootprint = x > roofMinX && x < HOUSE_BLOCK.cx + roofHalfW && z > HOUSE_BLOCK.cz - roofHalfD && z < HOUSE_BLOCK.cz + roofHalfD;
    if (onRoofFootprint && currentY > s.yTop * 0.5) return s.yTop;
    return Math.max(dipHeightAt(wx, wz), window.__s7land ? window.__s7land(wx, wz) : 0, window.__s7mapobjHeight ? window.__s7mapobjHeight(wx, wz) : 0); // 0 except down the pond/johad/canal banks (src/dips.js); S7 WIRING (shops-land): bridges, bunds, platforms under ?layout=new
  }

  function nearestMountable() {
    let nearest = null;
    let nearestDist = Infinity;
    for (const v of vehicles) {
      const d = player.position.distanceTo(v.position);
      if (d < v.preset.mountRadius && d < nearestDist) {
        nearest = v;
        nearestDist = d;
      }
    }
    return nearest;
  }

  function mount(vehicle) {
    mountedVehicle = vehicle;
    player.visible = false;
    camRig.target = vehicle.group;
    camRig.distance = vehicle.preset.cameraDistance;
    camRig.height = vehicle.preset.cameraHeight;
    const excludeRoots = vehicle.trolley ? [vehicle.group, vehicle.trolley.group] : [vehicle.group];
    camRig.setObstacles(cameraObstacles, excludeRoots);
  }

  // A trolley detached from the tractor (item 2) stays in the scene, standing where
  // it was left — this is the only reference main.js keeps to it once it's no longer
  // reachable via mountedVehicle.trolley.
  let looseTrolley = null;

  // "Visit place" (pause menu): stand the player on open ground a few metres from `place`, facing it. Candidate spots are
  // tried on rings around the place, nearest and most-southern first (the camera's usual approach side); a spot is kept only
  // if the body fits there and a straight line from it to the place's edge is free of walls.
  function visitPlace(place) {
    const clearLine = (ax, az, bx, bz) => {
      const n = 12;
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        if (positionBlocked({ x: ax + (bx - ax) * t, z: az + (bz - az) * t }, 0.35, [])) return false;
      }
      return true;
    };
    let best = null;
    for (let r = Math.max(8, place.radius * 0.55); r <= place.radius * 1.6 && !best; r += 3) {
      for (let k = 0; k < 24; k++) {
        const a = Math.PI / 2 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 12); // start due south (+z), alternate sides
        const x = place.x + Math.cos(a) * r, z = place.z + Math.sin(a) * r;
        if (x < -GROUND_HALF_EXTENT || x > GROUND_HALF_X || Math.abs(z) > GROUND_HALF_Z) continue;
        if (positionBlocked({ x, z }, PLAYER_COLLISION_RADIUS + 0.4, otherVehicleBoxes(null))) continue;
        if (!clearLine(x, z, place.x + (x - place.x) * 0.25, place.z + (z - place.z) * 0.25)) continue;
        best = { x, z };
        break;
      }
    }
    if (!best) return false;
    if (mountedVehicle) dismount();
    player.position.set(best.x, 0, best.z);
    player.position.y = groundHeightAt(best.x, best.z, 0);
    camRig.yaw = Math.atan2(best.x - place.x, best.z - place.z); // camera behind the player, looking at the place
    if (camRig.update) camRig.update();
    return true;
  }

  function dismount() {
    const v = mountedVehicle;
    const besideOffset = new THREE.Vector3(v.preset.body.w / 2 + 1.3, 0, 0);
    besideOffset.applyAxisAngle(new THREE.Vector3(0, 1, 0), v.group.rotation.y);
    player.position.copy(v.group.position).add(besideOffset);
    player.visible = true;
    camRig.target = player;
    camRig.distance = CAMERA_DISTANCE;
    camRig.height = CAMERA_HEIGHT;
    camRig.setObstacles(cameraObstacles, player);
    mountedVehicle = null;
    audio.setVehicle(null, 0);
  }

  // Sitting (item 5) — camera settles in tighter, ambience rises; same E key stands
  // back up (see the dedicated tick() branch below, mirroring mount/dismount).
  let sitting = false;

  function sitDown() {
    sitting = true;
    interactionCtx.sitting = true;
    camRig.distance = SIT_CAMERA_DISTANCE;
    camRig.height = SIT_CAMERA_HEIGHT;
    audio.setSitting(true);
  }

  function standUp() {
    sitting = false;
    interactionCtx.sitting = false;
    camRig.distance = CAMERA_DISTANCE;
    camRig.height = CAMERA_HEIGHT;
    audio.setSitting(false);
  }

  interactionCtx.onSitDown = sitDown;

  // Lying on the charpai (item 5 of the current queue) — same "camera settles,
  // ambience rises, same key stands back up" pattern as sitting above, just a lower
  // camera (lying down, not sitting up). Mutually exclusive with `sitting` — the
  // interaction system only offers one prompt at a time per position anyway.
  let lying = false;
  let endingSceneActive = false; // M8 — true once the player reaches the roof; freezes every ambient NPC routine so the staged family tableau below isn't immediately undone by their normal waypoint loops

  function lieDown() {
    lying = true;
    interactionCtx.lying = true;
    camRig.distance = LIE_CAMERA_DISTANCE;
    camRig.height = LIE_CAMERA_HEIGHT;
    audio.setSitting(true);
  }

  function standUpFromLying() {
    lying = false;
    interactionCtx.lying = false;
    camRig.distance = CAMERA_DISTANCE;
    camRig.height = CAMERA_HEIGHT;
    audio.setSitting(false);
  }

  interactionCtx.onLieDown = lieDown;

  // Pump water / water the tulsi (item 5) — the "simple water effect" is a small
  // pre-built mesh (src/village.js buildHouseInteriorProps), hidden by default and
  // flashed visible briefly here; the sound is the actual effect, this is just a
  // visual accent for it.
  function flashWaterMesh(mesh) {
    if (!mesh) return;
    mesh.visible = true;
    setTimeout(() => {
      mesh.visible = false;
    }, 1200);
  }

  // Pause menu (task 2) — freezes the tick loop's game-logic block (see tick() below:
  // `if (started && !paused)`) but keeps rendering, so the world stays visible, just
  // still, behind the panel. Releases pointer lock while open (so the panel is
  // clickable) and re-requests it on resume, desktop only.
  let paused = false;
  const _mmDir = new THREE.Vector3();
  const minimap = createMinimap({
    getPlayerPos: () => (mountedVehicle ? mountedVehicle.group.position : player.position),
    getCameraDir: () => camera.getWorldDirection(_mmDir),
    getObjective: () => currentWaypointTarget() || null,
    lanes: MAP_LANES,
    onOpen: () => freeRoam.openNotebook(),
  });
  const syncMinimapBtn = () => {
    const b = document.getElementById('pause-minimap-btn');
    if (b) b.innerHTML = minimap.isHidden() ? '<span class="btn-en">Minimap: off</span><span class="btn-hi">छोटा नक्शा: बंद</span>' : '<span class="btn-en">Minimap: on</span><span class="btn-hi">छोटा नक्शा: चालू</span>';
  };
  syncMinimapBtn();
  audio.setMasterVolume(loadSavedVolume(1));
  const pauseMenu = setupPauseMenu({
    onToggleMinimap: () => { minimap.setHidden(!minimap.isHidden()); syncMinimapBtn(); },
    isTouch: touch,
    initialQuality: currentQuality,
    initialVolume: loadSavedVolume(1),
    onOpen: () => {
      paused = true;
      if (!touch) document.exitPointerLock?.();
    },
    onResume: () => {
      paused = false;
      freeRoam.closeVisit();
      freeRoam.closeTasks();
      if (!touch && started) input.requestPointerLock();
    },
    onRestart: restartErrand,
    onQualityChange: setQuality,
    onVolumeChange: (v) => { audio.setMasterVolume(v); saveVolume(v); },
    onShowCredits: showCredits,
    onShowControls: showControlsHelp,
    onShowNotebook: () => freeRoam.openNotebook(),
    onShowVisit: () => freeRoam.openVisit(),
    onShowTasks: () => freeRoam.openTasks(),
  });
  const cycleBtn = document.getElementById('cycle-btn-touch');
  const insideBuilding = () => BUILDING_ROUTES.some((b) => b.zoneOf(player.position.x, player.position.z) > 0);
  const toggleCycle = (auto = false) => {
    if (!onCycle && insideBuilding()) return; // no remounting indoors
    onCycle = !onCycle;
    if (onCycle) playerCycle.attachRider(assetSlots, null, getCharacter()); // idempotent; a walker who mounts later gets the chosen rider then
    cycleSpeed = 0; cycleBar = 0; cycleLookedAtRest = true; // getting on: the first pedal stroke points the cycle where the camera looks
    cycleBtn?.classList.toggle('off', !onCycle);
    const key = touch ? 'the cycle button' : 'C';
    if (!auto) freeRoam.toast(onCycle ? `On the cycle. Press ${key} to get off.` : `On foot. Press ${key} to get back on the cycle.`, onCycle ? `साइकिल पर हो। उतरने के लिए ${touch ? 'साइकिल बटन' : 'C'} दबाओ।` : `पैदल हो। साइकिल पर चढ़ने के लिए ${touch ? 'साइकिल बटन' : 'C'} दबाओ।`, 3000);
  };
  if (touch && cycleBtn) {
    cycleBtn.classList.add('visible');
    cycleBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (started && !pauseMenu.isOpen() && !dialogue.isOpen) toggleCycle();
    });
  }

  // Tractor <-> bicycle quick switch (her 6 Dec order; decision logic in src/travelSwitch.js, zone maths in src/travelZone.js).
  // A tractor icon shows on the right while riding the cycle in a tractor zone (rig-legal road outside the village core); a bicycle
  // icon shows while on the tractor in the village or on a road the rig may not use. A tap swaps the ridden vehicle in place, same
  // spot, same heading, but ONLY where the new body fits: walls, no-vehicle zones, people, animals and other vehicles are tested with
  // the same guard the driven tractor uses (collision.js, playerVehicleGuard.js, agents registry); otherwise a toast says why.
  const tractorSwitchBtn = document.getElementById('tractor-switch-btn');
  const bikeSwitchBtn = document.getElementById('bike-switch-btn');
  const travelSwitch = createTravelSwitch();
  const canSwitchTravel = () => started && !paused && !pauseMenu.isOpen() && !dialogue.isOpen && !sitting && !lying && !endingSceneActive && !insideBuilding();
  const switchObstBuf = [];
  const clearOfPeople = (px, pz, yaw, hw, hl) => overlapDepth(px, pz, yaw, hw, hl, collectObstacles(px, pz, 12, roaming ? roaming.active : null, switchObstBuf), 0.6) <= 0; // 0.6 m of clear air around people, animals, other vehicles
  const fitsTractorAt = (px, pz, yaw) => {
    const tp = tractorVehicle.preset, hw = tp.body.w / 2 + 0.15, hl = tp.body.d / 2 + 0.15;
    if (px < -GROUND_HALF_EXTENT + 3 || px > GROUND_HALF_X - 3 || Math.abs(pz) > GROUND_HALF_Z - 3) return false;
    if (Math.abs(groundHeightAt(px, pz, 0)) > 0.08) return false; // level ground only: never a kerb, a step or a pond bank
    const boxes = otherVehicleBoxes(tractorVehicle).concat(zoneBoxes(px, pz, Math.hypot(hw, hl), STEP_LIMIT.tractor));
    if (tractorVehicle.trolley) boxes.push(orientedFootprintBox(tractorVehicle.trolley.group.position.x, tractorVehicle.trolley.group.position.z, tractorVehicle.trolley.group.rotation.y, TROLLEY_HALF_WIDTH, TROLLEY_HALF_LENGTH)); // it is left behind where it stands
    const q = { x: px, z: pz };
    if (orientedBoxOverlapsAnyBox(q, yaw, hw, hl, boxes) || orientedBoxOverlapsAnyBox(q, yaw, hw, hl, STATIC_COLLIDERS)) return false;
    resolveOrientedCollisions(q, yaw, hw, hl, boxes);
    if (Math.hypot(q.x - px, q.z - pz) > 0.02) return false; // the wall resolver had to move it: it does not fit
    return clearOfPeople(px, pz, yaw, tp.body.w / 2, tp.body.d / 2);
  };
  const fitsCycleAt = (px, pz, yaw) => {
    if (px < -GROUND_HALF_EXTENT + 2 || px > GROUND_HALF_X - 2 || Math.abs(pz) > GROUND_HALF_Z - 2) return false;
    const boxes = otherVehicleBoxes(null).concat(zoneBoxes(px, pz, CYCLE_HALF_L, STEP_LIMIT.cycle)), q = { x: px, z: pz };
    if (orientedBoxOverlapsAnyBox(q, yaw, CYCLE_HALF_W, CYCLE_HALF_L, boxes) || orientedBoxOverlapsAnyBox(q, yaw, CYCLE_HALF_W, CYCLE_HALF_L, STATIC_COLLIDERS)) return false;
    return clearOfPeople(px, pz, yaw, CYCLE_HALF_W, CYCLE_HALF_L);
  };
  const travelMode = () => (mountedVehicle ? (mountedVehicle.preset.kind === 'tractor' ? 'tractor' : 'other') : onCycle ? 'bike' : 'foot');
  const travelSpeed = () => (mountedVehicle ? mountedVehicle.speed || 0 : cycleSpeed);
  const refuse = (en, hi) => freeRoam.toast(en, hi, 2500);
  // tractor forward is (-sin ry, -cos ry); the cycle's is (sin h, cos h): ry = h + PI keeps the heading
  const placeTractor = (x, z, yawHint) => {
    if (!tractorVehicle || mountedVehicle || !canSwitchTravel() || !travelSwitch.canSwitch(travelSpeed())) return false;
    const lane = rigLaneHeading(x, z, 12), ry = yawHint;
    const yaws = [ry]; if (lane !== null) yaws.push(alignHeading(lane, ry - Math.PI) + Math.PI);
    const spot = findSpot(fitsTractorAt, x, z, yaws);
    if (!spot) return false;
    if (tractorVehicle.trolley) looseTrolley = tractorVehicle.detachTrolley(); // the trolley stays where it stood: F re-hitches it, same as ever
    tractorVehicle.group.position.set(spot.x, groundHeightAt(spot.x, spot.z, 0), spot.z);
    tractorVehicle.group.rotation.y = spot.yaw;
    tractorVehicle.speed = 0; tractorVehicle.pendingDx = 0; tractorVehicle.pendingDz = 0;
    player.position.set(spot.x, player.position.y, spot.z);
    mount(tractorVehicle);
    camRig.yaw = spot.yaw;
    travelSwitch.switched();
    return true;
  };
  const switchToTractor = () => {
    if (!tractorVehicle || mountedVehicle || !onCycle || !canSwitchTravel()) return;
    if (!travelSwitch.canSwitch(travelSpeed())) { refuse('Slow down to switch to the tractor.', 'ट्रैक्टर पर जाने के लिए धीमे हो जाओ।'); return; }
    if (!placeTractor(player.position.x, player.position.z, cycleHeading + Math.PI)) refuse('No room for the tractor here. Ride on a little.', 'यहाँ ट्रैक्टर के लिए जगह नहीं। थोड़ा आगे चलो।');
    else freeRoam.toast('On the tractor. Press E to get off.', 'ट्रैक्टर पर हो। उतरने के लिए E दबाओ।', 3000);
  };
  const switchToBike = () => {
    const v = mountedVehicle;
    if (!v || v.preset.kind !== 'tractor' || !canSwitchTravel()) return;
    if (!travelSwitch.canSwitch(travelSpeed())) { refuse('Slow down to switch to the bicycle.', 'साइकिल पर जाने के लिए धीमे हो जाओ।'); return; }
    const ry = v.group.rotation.y, h = ry + Math.PI, gx = v.group.position.x, gz = v.group.position.z;
    const fx = -Math.sin(ry), fz = -Math.cos(ry), rx = -fz, rz = fx, side = v.preset.body.w / 2 + 1.0, endL = v.preset.body.d / 2 + 1.4;
    let spot = null; // beside the tractor, then in front of it, then behind: the first place the cycle fits
    for (const [a, l] of [[0, side], [0, -side], [endL, 0], [-endL, 0], [0, side + 1.2], [0, -side - 1.2]]) { const px = gx + fx * a + rx * l, pz = gz + fz * a + rz * l; if (fitsCycleAt(px, pz, h)) { spot = { x: px, z: pz }; break; } }
    if (!spot) { refuse('No room to get off here. Drive on a little.', 'यहाँ उतरने की जगह नहीं। थोड़ा आगे चलो।'); return; }
    dismount();
    player.position.set(spot.x, groundHeightAt(spot.x, spot.z, 0), spot.z);
    if (!onCycle) toggleCycle(true); else playerCycle.attachRider(assetSlots, null, getCharacter());
    cycleHeading = h; cycleSpeed = 0; cycleBar = 0; cycleLookedAtRest = true; camRig.yaw = ry;
    travelSwitch.switched();
    freeRoam.toast('On the bicycle.', 'साइकिल पर हो।', 2500);
  };
  const onSwitchTap = (fn) => (e) => { e.preventDefault(); fn(); };
  if (tractorSwitchBtn) tractorSwitchBtn.addEventListener('pointerdown', onSwitchTap(switchToTractor));
  if (bikeSwitchBtn) bikeSwitchBtn.addEventListener('pointerdown', onSwitchTap(switchToBike));
  // Continue: a saved tractor ride is restored only where the tractor is allowed AND fits; otherwise she is back on the bicycle (never in a wall)
  const restoreSavedVehicle = (v, x, z, yaw) => {
    if (v === 'tractor' && tractorVehicle && Number.isFinite(x) && Number.isFinite(z)) {
      travelSwitch.reset();
      if (tractorZoneAt(x, z)) { const ry = Number.isFinite(yaw) ? yaw : cycleHeading + Math.PI; if (placeTractor(x, z, ry)) return; }
    }
  };
  // C4: B rings the handlebar bell while riding. Capture phase + stopImmediatePropagation so villageSounds.js's own
  // B-key ding (its listener, not ours) does not ring on top of it; on foot B still reaches that one.
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyB' || !started || !onCycle || mountedVehicle || pauseMenu.isOpen() || dialogue.isOpen) return;
    e.stopImmediatePropagation();
    if (!e.repeat) { playerCycle.ringBell(audio); storyBeats?.onBell(); }
  }, { capture: true });
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyC' && started && !e.repeat && !pauseMenu.isOpen() && !dialogue.isOpen) toggleCycle();
    if (e.code === 'KeyM' && started && !e.repeat && !pauseMenu.isOpen() && !dialogue.isOpen) {
      const muted = audio.toggleMute();
      freeRoam.toast(muted ? 'Sound off. Press M to turn it back on.' : 'Sound on.', muted ? 'आवाज़ बंद। फिर चालू करने के लिए M दबाओ।' : 'आवाज़ चालू।', 2500);
    }
    if (e.code === 'KeyT' && started && !e.repeat && !pauseMenu.isOpen() && !dialogue.isOpen) night.toggle();
    if (e.code !== 'KeyN' || !started || e.repeat) return;
    if (freeRoam.isOpen()) freeRoam.closeNotebook();
    else {
      if (!pauseMenu.isOpen()) pauseMenu.open();
      freeRoam.openNotebook();
    }
  });

  let lastAgentPX = NaN, lastAgentPZ = NaN; // 5 Dec (L5): player velocity for agents.put
  let holdGraceUntil = Infinity; let _preFrame = 0, _settleN = 0; let zoneHold = false, zoneHoldAt = 0, zoneHoldCool = 0; // zone stream hold (26 Nov): shares the prop hold's notice
  function tick(now) {
    requestAnimationFrame(tick);
    const _pt0 = performance.now();
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    if (peopleUpdate) { peopleUpdate(dt); return; } // ?people=1: the review page owns the frame
    if (gatherUpdate) gatherUpdate(started && paused ? 0 : dt);
    if (compareUpdate) compareUpdate(started && paused ? 0 : dt);
    updateCharacterAnims(started && paused ? 0 : dt);
    if (FOLLOW_SUN_SHADOWS) sunRig.position.set(Math.round(player.position.x), 0, Math.round(player.position.z));

    if (!started && zoneManager) { zoneManager.setKeepAll(true); const _gs = gateSpawns[(_preFrame++) % gateSpawns.length]; zoneManager.update(_gs.x, _gs.z, 0, null); syncPlaceBatches(); } else if (zoneManager) zoneManager.setKeepAll(false); // 6 Dec: alternate between the new-game spawn and the saved spot, so either button lands in a built village (no second wait) // 26 Nov: zones around the spawn build behind the title (the gate waits for them)
    if (zoneHold && zoneManager) { // 3 Dec: the zone hold is released here, not only in the update branch below, which never runs while held (an early Continue press deadlocked on the title); zones keep building while held
      zoneManager.update(player.position.x, player.position.z, 0, camera); syncPlaceBatches();
      if (zoneManager.holes(player.position.x, player.position.z) === 0 || _pt0 - zoneHoldAt > 1200) { zoneHold = false; zoneHoldCool = _pt0 + 2000; }
    }
    if (zoneHold && _pt0 < holdGraceUntil) zoneHold = false; // 7 Dec: never a frozen screen or notice in the first 10 s after the press (the loader built both spawns)
    const _held = started && _pt0 >= holdGraceUntil && (streamHold() || zoneHold); // the player outran the prop stream or the zone stream: freeze like pause, with a notice, instead of showing holes
    window.__holdWhy = _held ? { prop: streamHold(), zone: zoneHold } : null; setStreamHoldNotice(_held); window.__streamHolding = _held; // the title screen (ui.js launch) waits on this so the player never sees bare sky
    if (started && (paused || _held)) {
      // Drain any input that landed while paused so it doesn't fire the instant the
      // game resumes (e.g. an E press meant for the pause panel).
      input.consumeLookDelta();
      input.consumeInteract();
      input.consumeAttach();
    } else if (started) {
      input.update();
      const { yaw, pitch } = input.consumeLookDelta();
      camRig.addYawPitch(yaw, pitch);
      if (yaw || pitch) { cycleLookAt = now; if (Math.abs(cycleSpeed) < 0.3) cycleLookedAtRest = true; } // the cycle camera stops auto-following while the player looks round
      const interactPressed = input.consumeInteract();
      const attachPressed = input.consumeAttach();

      syncTractorDriver(tractorVehicle, mountedVehicle === tractorVehicle, roaming);
      { // tractor <-> bicycle icons (src/travelSwitch.js): which one is on offer follows the zone with hysteresis, a dwell and a cooldown
        const tp = mountedVehicle ? mountedVehicle.group.position : player.position;
        const offer = canSwitchTravel() ? travelSwitch.update(dt, tp.x, tp.z, travelMode()) : (travelSwitch.update(dt, tp.x, tp.z, 'foot'), null);
        tractorSwitchBtn?.classList.toggle('visible', offer === 'tractor' && !!tractorVehicle);
        bikeSwitchBtn?.classList.toggle('visible', offer === 'bike');
      }

      // NPC life (item 8) — runs regardless of dialogue/mount/sit state, same as the
      // ambient world around the player. MAA_POSITION is the same Vector3 object the
      // interaction point and waypoint system both hold a reference to, so syncing it
      // here makes "talk to Maa" and the waypoint arrow/glow follow her as she walks.
      // M8 — frozen once the roof ending starts (onReachRoofEnding above has already
      // moved these NPCs onto the roof; their normal loops would otherwise walk them
      // straight back to their usual ground-level spots on the very next frame).
      if (!endingSceneActive) {
        if (maaFollowing) maaFollow(dt);
        else maaWalk(dt);
        halwaiStir(dt); // halwai's own idle animation (src/main.js) — not animate(), see buildCharacterNpc's doc comment
        childWalk(dt);
        if (paperRound && paperRound.postmanWaiting()) { // 14 Dec: he waits in front of the dak ghar door (local -2, 3 of post_office_v2)
          postmanRound = postmanRound || postmanNpc.position.clone();
          const a = ANCHORS.post, c = Math.cos(a.ry), s = Math.sin(a.ry);
          postmanNpc.position.set(a.x - 2 * c + 3 * s, postmanRound.y, a.z + 2 * s + 3 * c);
          postmanNpc.rotation.y = a.ry;
        } else if (postmanRound) { // met: he stays until the player is well away, then is back on his round (no visible jump, no walking through houses)
          const p = mountedVehicle ? mountedVehicle.group.position : player.position;
          if (p.distanceTo(postmanNpc.position) > 40 && p.distanceTo(postmanRound) > 40) { postmanNpc.position.copy(postmanRound); postmanRound = null; }
        } else if (!(storyBeats && storyBeats.postmanHeld())) postmanWalk(dt); // M4: a rung bell makes him stop and wait
        if (sisterFollowing) sisterFollow(dt);
      }
      MAA_POSITION.copy(maaNpc.position);
      pAdd('npcLifeHead', performance.now() - _pt0);
      const _qm = performance.now();
      { const _q = performance.now(); bazaarLife.update(dt); pAdd('bazaarLife', performance.now() - _q); }
      { // 5 Dec (L5): one registry frame per game frame, and the player in it at its TRUE size (on foot 0.35, cycle 0.6, tractor
        // 1.6, other rideables their half-diagonal) with velocity from this frame's move, so traffic yields to it predictively.
        agents.tick();
        const pp = mountedVehicle ? mountedVehicle.group.position : player.position, px = pp.x, pz = pp.z;
        const pr = mountedVehicle ? (mountedVehicle.preset.kind === 'tractor' ? 1.6 : Math.max(0.6, Math.hypot(mountedVehicle.preset.body.w, mountedVehicle.preset.body.d) / 2)) : onCycle ? 0.6 : 0.35;
        const ok = Number.isFinite(lastAgentPX) && dt > 0;
        // 6 Dec: the true oriented body rides along (hl, hw, yaw) for readers that want more than the circle; the cart reports at its assembly centre
        const hbd = mountedVehicle ? hardBodyOf(mountedVehicle) : onCycle ? { cx: px, cz: pz, yaw: cycleHeading, hw: CYCLE_HALF_W, hl: CYCLE_HALF_L } : null;
        agents.put('player', 'player', hbd ? hbd.cx : px, hbd ? hbd.cz : pz, pr, ok ? (px - lastAgentPX) / dt : 0, ok ? (pz - lastAgentPZ) / dt : 0, false, hbd ? hbd.hl : 0, hbd ? hbd.hw : 0, hbd ? hbd.yaw : 0);
        lastAgentPX = px; lastAgentPZ = pz;
      }
      if (roaming) { try { roaming.update(dt); } catch (e) { roaming = null; console.warn('[roaming_traffic]', e); } }
      try { crowdMod.setPlayer(player.position.x, player.position.z); } catch (e) { /* crowd is optional */ }
      try { for (const [cw, g] of [[cwMaa, maaNpc], [cwChild, childNpc], [cwPostman, postmanNpc], [cwSister, sisterNpc]]) { const on = g.visible !== false && g.position.y < 1.5; if (on && !cw.on) crowdMod.register(cw, g.position.x, g.position.z); else if (on) crowdMod.update(cw, g.position.x, g.position.z); else crowdMod.remove(cw); } } catch (e) { /* crowd is optional */ }
      if (women) { try { women.update(dt); } catch (e) { women = null; console.warn('[women]', e); } }
      if (men) { try { men.update(dt); } catch (e) { men = null; console.warn('[men]', e); } }
      if (kids) { try { kids.update(dt); } catch (e) { kids = null; console.warn('[kids]', e); } }
      try { crowdMod.endFrame(); } catch (e) { /* counters only */ }

      // Idle-breathing/walk-cycle rock (src/characters.js) for the three
      // characters that actually move or stand around (halwai's own
      // createStirLoop above already animates him) — "moving" is just "did
      // this NPC's own position change noticeably since last frame", so this
      // needs no extra plumbing into the waypoint/stationary logic above.
      for (const c of [maaAnim, postmanAnim, dadaAnim]) {
        const moved = c.prev.distanceTo(c.root.position) > 0.002;
        c.prev.copy(c.root.position);
        c.animate(dt, moved);
      }

      // M6 (docs/STORY.md) — the monkey ambush triggers itself, not an interaction
      // point: once the player has walked far enough from the darzi carrying the
      // kurta, it snatches it. A simple distance check, not a trigger volume system —
      // consistent with how little else in this codebase needs one.
      if (quest.step === QUEST_STEPS.HAVE_KURTA && DARZI_POSITION) {
        const d = Math.hypot(player.position.x - DARZI_POSITION.x, player.position.z - DARZI_POSITION.z);
        if (d > 8) startMonkeyChase();
      }
      if (monkeyChaseUpdate) monkeyChaseUpdate(dt);

      // Item 8 (audio mix pass) — the whole mix ducks under the dialogue panel,
      // same as it would duck under actual voice lines if there were any.
      audio.setDialogueOpen(dialogue.isOpen);

      // Bugfix 2/4 — default the attach/detach prompt to hidden every frame; only the
      // mounted-tractor branch below re-shows it, on the specific frames it applies.
      // Simpler and more robust than remembering to hide it in every other branch
      // (dialogue/sitting/lying/walking) whenever mountedVehicle stops being a tractor.
      hideAttachPrompt();

      if (dialogue.isOpen) {
        // Dialogue pauses movement/interaction entirely — it advances only on
        // click/tap/Space (handled inside Dialogue itself), not E.
        hideInteractPrompt();
      } else if (sitting) {
        setInteractPrompt('खड़े हो जाएं', 'Stand up');
        if (interactPressed) standUp();
      } else if (lying) {
        setInteractPrompt('खड़े हो जाएं', 'Stand up');
        if (interactPressed) standUpFromLying();
      } else if (mountedVehicle) {
        playerCycle.update(dt, false, 0, 0);
        // Bugfix 2/4 — a stable snapshot for this whole frame: `dismount()` below
        // sets the outer `mountedVehicle` to null, and it must run LAST in this
        // branch (E is unconditional now, see below) — reading the outer variable
        // again after that point would throw. Every read in this branch uses
        // `vehicle`, never `mountedVehicle`, until the final dismount() call.
        const vehicle = mountedVehicle;
        if (vehicle.preset.kind === 'tractor') { // 7 Dec: ground feel (src/groundFeel.js): surface speed, body pitch / roll / lift, breaker kick, buzz
          tractorFeel.update(dt, vehicle.group.position.x, vehicle.group.position.z, vehicle.group.rotation.y, vehicle.speed, performance.now() / 1000);
          vehicle.feel = tractorFeel; vehicle.surfaceScale = tractorFeel.speedScale;
        }
        vehicle.update(dt, input); // proposes vehicle.pendingDx/pendingDz — does not move it (see vehicles.js)
        const p = vehicle.preset;
        // Playtest bug 5: a vehicle blocked by a wall kept its internal `speed`
        // slowly damping toward 0 over several more seconds (this project's vehicles
        // accelerate/decelerate deliberately slowly) even though resolveCollisions
        // was pinning its position at the wall the whole time — the still-large
        // deceleration kept the tractor's brake-dip body pitch (kind === 'tractor'
        // branch below) clamped near its max for that entire tail, sinking its nose
        // corner below ground. A real vehicle stops on contact, not several seconds
        // later, so zero `speed` immediately when collision actually had to correct
        // the position (a no-op graze under 1cm is not treated as a stop).
        const preCollisionX = vehicle.group.position.x;
        const preCollisionZ = vehicle.group.position.z;
        // Structural fix (playtest, item 2) — the one swept movement resolver
        // every moving body in this game goes through now, instead of writing
        // the full delta directly and separately resolving only the endpoint
        // (which a fast-moving vehicle could tunnel a thin wall between, in one
        // frame).
        //
        // Bugfix (defect 2 of the real playtest regression, screenshot evidence):
        // a circle can't correctly represent the tractor's own rectangular body
        // either — the tractor is now resolved as a true oriented box, at its real
        // half-extents and current yaw, exactly like the trolley below (see
        // src/collision.js). Bike/cart stay circles (their own report didn't flag
        // them and neither produced a reproducible failure — see
        // tools/trolley-corner-test.js), but with the circumscribing half-diagonal
        // radius (Math.hypot, not the old Math.max) so their own corners are never
        // outside their own collision circle either.
        // 5 Dec (L5): soft for people / animals (ease to 1.5 m/s when one is within 1.2 m of the nose), solid for raised zones,
        // and a rise guard so no player vehicle climbs a kerb or plinth (src/playerVehicleGuard.js).
        const pendLen = Math.hypot(vehicle.pendingDx, vehicle.pendingDz);
        // 6 Dec: HARD for people, animals and other vehicles (src/playerVehicleGuard.js): braking curve planned HARD.GAP short of the body
        // in the path (the tractor's trolley counts as a second body), emergency decel limit for a step-out, push-out below. Reverse = other side.
        const hb = hardBodyOf(vehicle), hObst = collectObstacles(hb.cx, hb.cz, 16, roaming ? roaming.active : null, hardObstBuf);
        if (pendLen > 1e-4 && hObst.length) {
          const ux = vehicle.pendingDx / pendLen, uz = vehicle.pendingDz / pendLen;
          let bc = brakeCap(hb.cx, hb.cz, ux, uz, hb.hl, hb.hw, hObst), cap = bc.cap, id = bc.id, gap = bc.gap;
          const tw = vehicle.trolley && vehicle.trolley.attached ? vehicle.trolley : null;
          if (tw) { const tc = brakeCap(tw.group.position.x, tw.group.position.z, ux, uz, TROLLEY_HALF_LENGTH, TROLLEY_HALF_WIDTH, hObst); if (tc.cap < cap) { cap = tc.cap; id = tc.id; gap = tc.gap; } }
          const spd = pendLen / dt;
          if (cap < spd) {
            const prev = vehicle.hardPrevSpd !== undefined ? vehicle.hardPrevSpd : spd, k = Math.min(spd, Math.max(cap, prev - HARD.EMERGENCY * dt)) / spd;
            vehicle.pendingDx *= k; vehicle.pendingDz *= k; vehicle.speed *= k;
            if (id !== null && gap < 10) agents.markYield(id);
          }
        }
        vehicle.hardPrevSpd = dt > 0 ? Math.hypot(vehicle.pendingDx, vehicle.pendingDz) / dt : 0;
        const drivenBx = drivenBoxes(vehicle), vy0 = groundHeightAt(preCollisionX, preCollisionZ, 0);
        if (p.kind === 'tractor') {
          resolveOrientedMove(vehicle.group.position, vehicle.group.rotation.y, vehicle.pendingDx, vehicle.pendingDz, p.body.w / 2, p.body.d / 2, drivenBx);
        } else {
          moveSmallVehicle(vehicle, vehicle.pendingDx, vehicle.pendingDz, drivenBx);
        }
        vehicle.group.position.x = THREE.MathUtils.clamp(vehicle.group.position.x, -GROUND_HALF_EXTENT, GROUND_HALF_X);
        vehicle.group.position.z = THREE.MathUtils.clamp(vehicle.group.position.z, -GROUND_HALF_Z, GROUND_HALF_Z);
        { const nx = vehicle.group.position.x, nz = vehicle.group.position.z;
          if (riseBlocked(vy0, groundHeightAt(nx, nz, 0), Math.hypot(nx - preCollisionX, nz - preCollisionZ), STEP_LIMIT[VEH_CLASS[p.kind]] ?? STEP_LIMIT.cart, nx, nz)) { vehicle.group.position.x = preCollisionX; vehicle.group.position.z = preCollisionZ; } }
        if (hObst.length) { // 6 Dec: contact limit (the tractor + trolley are pushed as one rigid pair, as the wall rule does)
          const hb2 = hardBodyOf(vehicle), tw = p.kind === 'tractor' && vehicle.trolley && vehicle.trolley.attached ? vehicle.trolley : null;
          const c = { x: hb2.cx, z: hb2.cz }, wallBx = drivenBx;
          hardKeepOut(c, hb2.yaw, hb2.hw, hb2.hl, hObst, wallBx, hb2.cx - (vehicle.group.position.x - preCollisionX), hb2.cz - (vehicle.group.position.z - preCollisionZ));
          vehicle.group.position.x += c.x - hb2.cx; vehicle.group.position.z += c.z - hb2.cz;
          if (tw) {
            const tp = { x: tw.group.position.x + (c.x - hb2.cx), z: tw.group.position.z + (c.z - hb2.cz) };
            const tx0 = tp.x, tz0 = tp.z;
            hardKeepOut(tp, tw.group.rotation.y, TROLLEY_HALF_WIDTH, TROLLEY_HALF_LENGTH, hObst, wallBx, tx0, tz0);
            vehicle.group.position.x += tp.x - tx0; vehicle.group.position.z += tp.z - tz0;
          }
        }
        const collisionCorrection = Math.hypot(vehicle.group.position.x - preCollisionX, vehicle.group.position.z - preCollisionZ);
        const properlyBlocked = Math.hypot(vehicle.pendingDx, vehicle.pendingDz) - collisionCorrection > 0.01;
        if (properlyBlocked) {
          vehicle.speed = 0;
          // Zeroing speed alone still leaves this frame's brake-dip body pitch/roll
          // (computed inside vehicle.update() above, before this correction was
          // known) damping back to level over the next several frames — while the
          // player holds the throttle into the wall, speed keeps re-ramping up from
          // 0 and getting rezeroed every frame, so the dip never gets a chance to
          // relax. A vehicle pinned against a wall should read as stopped, not mid-
          // dive, so snap the body level immediately instead of waiting for it.
          if (vehicle.bodyPivot) {
            vehicle.bodyPivot.rotation.x = 0;
            vehicle.bodyPivot.rotation.z = 0;
          }
        }
        audio.setVehicle(vehicle.preset.kind, vehicle.speed / vehicle.preset.maxSpeed, p.kind === 'tractor' ? tractorFeel.rough * Math.min(1, Math.abs(input.moveZ)) : 0); // 7 Dec: engine labours on rough ground

        // Structural fix (playtest, item 2) — the towed trolley's own position:
        // computed and resolved AFTER the tractor above, so it always rigidly
        // targets the tractor's real (already-resolved) hitch point, never a
        // stale pre-collision one. If the trolley is blocked short of that
        // target, the shortfall is subtracted from the TRACTOR's position too —
        // "when the trolley is blocked, the tractor is blocked with it" — instead
        // of the trolley silently breaking its rigid link to slide along a wall
        // on its own while the tractor keeps driving.
        if (p.kind === 'tractor' && vehicle.trolley && vehicle.trolley.attached) {
          const trolley = vehicle.trolley;
          const trolleyPrevX = trolley.group.position.x;
          const trolleyPrevZ = trolley.group.position.z;
          trolley.updateYawHinge(dt, vehicle);
          const target = trolley.hitchTargetPosition(vehicle);
          // Bugfix (defect 2): resolved as the trolley's real oriented bed
          // footprint (half-extents, at its current yaw), not a circle.
          const { shortfallX, shortfallZ } = resolveTowedMove(trolley.group.position, trolley.group.rotation.y, target, TROLLEY_HALF_WIDTH, TROLLEY_HALF_LENGTH, drivenBx);
          if (Math.abs(shortfallX) > 1e-4 || Math.abs(shortfallZ) > 1e-4) {
            vehicle.group.position.x -= shortfallX;
            vehicle.group.position.z -= shortfallZ;
            // Bugfix (defect 3 of the real playtest regression): this used to
            // write the tractor's position directly and never resolve it —
            // pulling the tractor back by the trolley's shortfall can itself
            // walk the tractor into a wall or another vehicle behind it, with
            // nothing to catch that. Route it through the same oriented
            // resolver every other write to this position goes through.
            resolveOrientedCollisions(vehicle.group.position, vehicle.group.rotation.y, p.body.w / 2, p.body.d / 2, otherVehicleBoxes(vehicle));
            vehicle.speed = 0;
          }
          trolley.finishMoveStep(dt, trolleyPrevX, trolleyPrevZ);
        }
        if (p.kind === 'tractor') { // 7 Dec: never stuck (src/vehicleEscape.js, proved on the real bazaar by tools/bazaar-stuck-sweep.mjs)
          const tw = vehicle.trolley && vehicle.trolley.attached ? vehicle.trolley : null;
          escHw = p.body.w / 2; escHl = p.body.d / 2; escBx = drivenBx; escObst = hObst; escTrolley = tw; escLimit = STEP_LIMIT.tractor;
          escS.x = vehicle.group.position.x; escS.z = vehicle.group.position.z; escS.yaw = vehicle.group.rotation.y;
          if (escapeStuck(escS, dt, -input.moveZ, input.moveX, escClear, ESC_TRACTOR, escRise)) {
            vehicle.group.position.x = escS.x; vehicle.group.position.z = escS.z; vehicle.group.rotation.y = escS.yaw; vehicle.speed = 0;
            if (tw) { trolleyPoseFor(escS.x, escS.z, escS.yaw, tw.yaw, TRACTOR_HITCH_Z, TROLLEY_HITCH_LOCAL_Z, escTp); tw.group.position.x = escTp.x; tw.group.position.z = escTp.z; tw.yaw = escTp.yaw; tw.group.rotation.y = escTp.yaw; }
          }
        }

        // Trolley attach/detach (bugfix 2/4) — entirely separate from mount/dismount
        // below: its own key (F desktop / #attach-hint's own tap target on touch,
        // both via consumeAttach()), its own prompt (setAttachPrompt/hideAttachPrompt),
        // shown only on the frames it's actually possible. The two used to share E/one
        // prompt, which is what let mounting (or a held E's native key-repeat)
        // interfere with attaching/detaching.
        if (p.kind === 'tractor') {
          const candidateTrolley = vehicle.trolley || looseTrolley;
          if (!vehicle.trolley && candidateTrolley) {
            const hitchDist = vehicle.hitchWorldPoint.distanceTo(candidateTrolley.hitchWorldPoint);
            const eligible = vehicle.speed < -0.05 && hitchDist < p.attachRadius;
            if (eligible) {
              setAttachPrompt('ट्रॉली जोड़ें', 'Attach trolley');
              // attachTrolley() now refuses (returns false) if the trolley's
              // computed rest position is blocked, rather than placing it there —
              // only clear looseTrolley / count this as attached on success, so a
              // blocked attach leaves the trolley exactly where it was and the
              // prompt still showing, instead of silently doing nothing while the
              // UI acts like it worked.
              if (attachPressed && vehicle.attachTrolley(candidateTrolley)) {
                looseTrolley = null;
              }
            } else {
              hideAttachPrompt();
            }
          } else if (vehicle.trolley) {
            setAttachPrompt('ट्रॉली अलग करें', 'Detach trolley');
            if (attachPressed) {
              looseTrolley = vehicle.detachTrolley();
            }
          } else {
            hideAttachPrompt();
          }
        } else {
          hideAttachPrompt();
        }

        // E is ALWAYS just mount/dismount now, unconditionally — must run last in
        // this branch (see the note where `vehicle` is captured, above).
        setInteractPrompt('उतर जाएं', 'Dismount');
        if (interactPressed) dismount();
      } else {
        forward.set(-Math.sin(camRig.yaw), 0, -Math.cos(camRig.yaw));
        right.set(Math.cos(camRig.yaw), 0, -Math.sin(camRig.yaw));

        moveDir.set(0, 0, 0);
        moveDir.addScaledVector(forward, -input.moveZ);
        moveDir.addScaledVector(right, input.moveX);
        if (moveDir.lengthSq() > 1) moveDir.normalize();

        // Structural fix (playtest, item 2) — swept resolveMove(), same as every
        // other moving body, instead of moving the full step then resolving only
        // the endpoint.
        if (onCycle && insideBuilding()) { toggleCycle(true); freeRoam.toast('You got off the cycle to go indoors.', 'अंदर जाने के लिए साइकिल से उतर गए।', 3000); }
        let walkSound = moveDir.lengthSq() > 0.01, walkMag = moveDir.length();
        if (onCycle) {
          // Real cycle (stepCycle above): W pedals, S brakes then walks it back, A/D turn the handlebar (heading changes, never sideways),
          // and turn it on the spot at a standstill; on touch the stick's forward = pedal, sideways = steer.
          const pedal = -input.moveZ, steerIn = input.moveX;
          cyclePedalling = pedal > 0.1 && cycleSpeed > 0;
          stepCycle(dt, pedal, steerIn, input.sprint);
          // Camera: yaw follows the heading ~0.25 s late (unless the player is looking round), always from behind, even reversing.
          if (now - cycleLookAt > 1200 && (Math.abs(cycleSpeed) > 0.3 || Math.abs(cycleYawRate) > 0.05)) {
            const camWant = cycleHeading + Math.PI;
            camRig.yaw += Math.atan2(Math.sin(camWant - camRig.yaw), Math.cos(camWant - camRig.yaw)) * (1 - Math.exp(-dt / CYCLE_CAM_LAG));
          }
          moveDir.set(Math.sin(cycleHeading), 0, Math.cos(cycleHeading)); // the cycle model follows the heading, also when turned on the spot
          walkSound = Math.abs(cycleSpeed) > 0.1; walkMag = Math.abs(cycleSpeed) / MOVE_SPEED;
        } else {
          cycleSpeed = 0;
          movePlayerBy(moveDir.x * MOVE_SPEED * dt, moveDir.z * MOVE_SPEED * dt);
        }
        const underSurface = surfaceAt(player.position.x, player.position.z);
        playerPet?.update(dt);
        playerCycle.update(dt, onCycle, moveDir.x, moveDir.z, { pedalling: onCycle && cyclePedalling, surface: underSurface, heading: cycleHeading, speed: cycleSpeed, bar: cycleBar });
        audio.setCycleRide?.(onCycle, Math.abs(cycleSpeed), onCycle && cyclePedalling, playerCycle.roughness);
        if (onCycle && !bellHintShown && !touch && playerCycle.ridingSeconds > 5) {
          bellHintShown = true;
          try { bellHintShown = localStorage.getItem('dopahar.bellHint') === '1'; localStorage.setItem('dopahar.bellHint', '1'); } catch (e) { /* private mode: show it once per session */ }
          if (!bellHintShown) freeRoam.toast('Press B to ring your cycle bell.', 'साइकिल की घंटी बजाने के लिए B दबाओ।', 4500);
          bellHintShown = true;
        }
        audio.setWalking(walkSound, walkMag);
        audio.setSurface(underSurface);

        const nearby = nearestMountable();
        if (nearby) {
          const hi = VEHICLE_LABEL_HI[nearby.preset.label] || nearby.preset.label;
          setInteractPrompt(`${hi} पर बैठें`, `Mount ${nearby.preset.label}`);
          if (interactPressed) mount(nearby);
        } else {
          // Interaction points (item 1) — foot only, checked here since this branch
          // only runs when the player isn't mounted. Mounting takes priority above;
          // in practice the two never overlap (vehicles and interaction points are
          // placed apart from each other).
          const nearestPoint = findNearestInteraction(player.position, interactionCtx);
          if (nearestPoint) {
            const label = resolveLabel(nearestPoint, interactionCtx);
            setInteractPrompt(label.hi, label.en);
            if (interactPressed) nearestPoint.onInteract(interactionCtx);
          } else {
            hideInteractPrompt();
          }
        }
      }

      if (isDevMode() && (devPenTick++ & 15) === 0) devCheckPenetration(); // dev guard: every 16th frame is plenty

      pAdd('midPlayer', performance.now() - _qm);
      { const _q = performance.now(); camRig.update(); pAdd('camRig', performance.now() - _q); }
      if (!Object.prototype.hasOwnProperty.call(camRig, 'update')) playerCycle.applyCamera(camera, onCycle && !mountedVehicle && !sitting && !lying, THREE.MathUtils.clamp((camRig._effectiveDistance - camRig.distance + 1) / 0.8, 0, 1)); // C4 sway/lag + look-ahead; the sideways slide fades out when a wall has pulled the camera in, so it never pushes it into the wall; skipped while a screenshot has frozen the rig
      if (mountedVehicle && mountedVehicle.preset.kind === 'tractor' && !Object.prototype.hasOwnProperty.call(camRig, 'update')) { camera.position.y += tractorFeel.shakeY; camera.translateX(tractorFeel.shakeX); } // 7 Dec: ground shake, 0 at rest
      { const _q = performance.now(); audio.update(dt); pAdd('audio', performance.now() - _q); }
      const _qd = performance.now();
      dust.update(dt, now / 1000);
      updateSky(sky, now / 1000, camera);
      { // reused entry objects and array: no per-frame allocation
        const cs = _csEntries, nv = vehicles.length;
        cs.length = nv + 1;
        for (let i = 0; i < nv; i++) {
          const v = vehicles[i], e = _csPool[i] || (_csPool[i] = { x: 0, z: 0, radiusX: 0, radiusZ: 0 });
          e.x = v.group.position.x; e.z = v.group.position.z; e.radiusX = v.preset.body.w / 2 + 0.3; e.radiusZ = v.preset.body.d / 2 + 0.3;
          cs[i] = e;
        }
        _csTrolley.x = trolleyForShadows.group.position.x; _csTrolley.z = trolleyForShadows.group.position.z;
        cs[nv] = _csTrolley;
        contactShadows.update(cs);
      }
      pAdd('dustSkyShadow', performance.now() - _qd);
      updateDayline(dayProgressForQuestStep(quest.step), dt);
      night.update(dt);
      lampNight.value = night.mix;
      updateLampPools(player.position.x, player.position.z, night.mix);
      audio.setNight(night.mix);
      audio.setDayProgress(dayProgressForQuestStep(quest.step));
      // Distant radio fade (item 7) — uses whatever the player is actually "at"
      // (on foot, or the vehicle they're driving/sitting on), not the camera, so it
      // doesn't fade with a wide third-person zoom.
      const listenerPos = mountedVehicle ? mountedVehicle.group.position : player.position;
      audio.setListenerDistanceToRadio(listenerPos.distanceTo(HALWAI_NPC_POSITION));
      audio.setListenerDistanceToWater(distanceToCanalWater(listenerPos.x, listenerPos.z));
      {
        let bestKind = null, bestC = 0, cattleD = Infinity;
        for (const pl of PLACES) {
          const d = Math.hypot(listenerPos.x - pl.x, listenerPos.z - pl.z);
          const c = 1 - d / pl.radius;
          if (c > bestC) { bestC = c; bestKind = pl.kind; }
          if (pl.id === 'gaushala') cattleD = Math.min(cattleD, d); else if (pl.id === 'dairy') cattleD = Math.min(cattleD, d + 12); // fewer animals at the dairy: heard as if farther
        }
        audio.setPlaceAmbience(bestKind, bestC);
        audio.setListenerDistanceToCattle?.(cattleD);
      }
      const _qp = performance.now();
      { const _q = performance.now(); if (zoneManager) zoneManager.update(listenerPos.x, listenerPos.z, dt, camera); pAdd('zoneManager', performance.now() - _q); }
      // 26 Nov: the player outran the zone stream (a zone inside its own radius is not built yet): hold briefly, never show a hole. Max 6 s a time.
      if (zoneManager && started) {
        const _h = zoneManager.holes(listenerPos.x, listenerPos.z);
        if (_h > 0 && !zoneHold && _pt0 > zoneHoldCool) { zoneHold = true; zoneHoldAt = _pt0; _lm.zoneHolds = (_lm.zoneHolds || 0) + 1; }
        else if (zoneHold && (_h === 0 || _pt0 - zoneHoldAt > 1200)) { zoneHold = false; zoneHoldCool = _pt0 + 2000; }
      }
      syncPlaceBoards();
      { const _q = performance.now(); syncPlaceBatches(); pAdd('syncPlaceBatches', performance.now() - _q); }
      if (fieldSarson) fieldSarson.visible = Math.hypot(listenerPos.x - FIELD_CENTER.x, listenerPos.z - FIELD_CENTER.z) < 95;
      if (fieldCane) fieldCane.visible = Math.hypot(listenerPos.x - FIELD_CENTER.x, listenerPos.z - FIELD_CENTER.z) < 95; // cane blocks only draw near the khet (draw-call ceiling elsewhere)
      setPlantFocus(listenerPos.x, listenerPos.z);
      if (bgHousesGroup) bgHousesGroup.userData.updateVisibility(listenerPos.x, listenerPos.z);
      if (villageHouses) villageHouses.update(listenerPos.x, listenerPos.z);
      { const _q = performance.now(); freeRoam.update(dt); pAdd('freeRoam', performance.now() - _q); }
      if (paperRound) { try { paperRound.update(dt); } catch (e) { console.warn('[paperRound]', e); } }
      if (heroCast) { try { heroCast.update(dt); } catch (e) { heroCast = null; console.warn('[heroCast]', e); } }
      if (chowkidarGate) chowkidarGate.update(dt); // 8 Dec (row 34): seated watchman at the welcome gate, greets once per 20 s
      { const _q = performance.now(); minimap.update(dt); pAdd('minimap', performance.now() - _q); }
      { const _q = performance.now(); ambientLife.update(dt, listenerPos.x, listenerPos.z); pAdd('ambientLife', performance.now() - _q); }
      ensureStoryBeats();
      if (storyBeats) storyBeats.update(dt);
      if (sideJobs) sideJobs.update(dt);
      // steam is one extra draw call: only shown/updated near the stall (also keeps the hero-zone budget at its ceiling-safe level)
      teaSteam.points.visible = Math.abs(listenerPos.x - TEA_SHOP_POS.x) < 28 && Math.abs(listenerPos.z - TEA_SHOP_POS.z) < 28;
      if (teaSteam.points.visible) teaSteam.update(dt);
      halwaiFire.points.visible = Math.abs(listenerPos.x - HALWAI_CENTER.x) < 30 && Math.abs(listenerPos.z - HALWAI_CENTER.z) < 30;
      for (const l of halwaiFire.lights) l.visible = halwaiFire.points.visible;
      if (halwaiFire.points.visible) halwaiFire.update(dt);
      updateWater(performance.now() / 1000);
      for (const m of distGated) { const g = m.userData.distGate; const v = Math.hypot(camera.position.x - g.x, camera.position.z - g.z) < g.r + g.range; if (v !== m.visible) { m.visible = v; requestColliderRebuild(); } } // stock cells carry derived colliders only while drawn

      camera.updateMatrixWorld(); // fresh matrixWorldInverse for this frame's projection below
      updateWaypoint({
        glowMesh: waypointGlow,
        arrowEl: waypointArrowEl,
        arrowShapeEl: waypointArrowShapeEl,
        camera,
        targetPos: currentWaypointTarget(),
        time: now / 1000,
        width: window.innerWidth,
        height: window.innerHeight,
      });
      pAdd('fromZoneToEnd', performance.now() - _qp);
    }

    renderer.info.reset();
    const _pt1 = performance.now();
    // The opaque title overlay hides the canvas until Play: skip the 3D render so the main thread spends the loading
    // time on loading (and uploading textures a few per frame). The first render happens on the Play press (D1).
    // Paused from markReady until the Play button has been on screen for a moment: an upload in that window delayed the
    // button's own paint by ~0.5 s (D1). Uploads resume behind the visible button while the player reads the title.
    const _gateQuiet = !!window.__readyAt && _pt1 < window.__readyAt + 300; // 26 Nov: the gate itself waits for uploads, so they run all through loading; only the beat after the button appears is quiet
    // One upload per frame, and only while frames are flowing (the last frame interval under 60 ms): a burst of uploads
    // queues mip generation in the GPU process and the page stops presenting frames, Play button included.
    const _flowing = _pt0 - _lastTickAt < 60; _lastTickAt = _pt0;
    if (!renderOK) { if (!_noWarm && !_gateQuiet && _flowing) warmTextures(_pt1, _warmBurst ? 25 : 0); }
    else if (_pt1 < postPressWarmUntil) { // load-play: zones that stream in after Play get their shaders submitted and textures uploaded a slice per frame, not all inside one render()
      warmTextures(_pt1, 8);
      if (_pt1 >= postPressCompileAt) { postPressCompileAt = _pt1 + 800; preCompile(); }
    }
    if (renderOK) { if (!_lm.firstRender) _lm.firstRenderStart = _pt1; (DBG_OFF.has('post') ? renderer.render(scene, camera) : composer.render()); if (!_lm.firstRender) { _lm.firstRender = performance.now(); window.__firstFrameDrawn = true; _lm.programs = renderer.info.programs.length; _lm.textures = renderer.info.memory.textures; _lm.geometries = renderer.info.memory.geometries; _lm.calls = renderer.info.render.calls; } }
    // 7 Dec (Continue still showed a loading screen): the title used to drop on the first frame, then the zone/prop hold could start a frame
    // later ('Loading the next part of the village' over a frozen view), most of all on Continue at a saved spot far from the opening point.
    // The title (ui.js launch) now waits for this: first frame drawn, no hold, no unbuilt zone at the player, for 6 frames in a row (8 s cap after the first frame).
    if (started && renderOK && !window.__startSettled && window.__firstFrameDrawn) { const _pp = propPos(); const ok = !_held && !zoneHold && !streamHold() && (!zoneManager || zoneManager.holes(_pp.x, _pp.z) === 0); _settleN = ok ? _settleN + 1 : 0; if (_settleN >= 6 || (!_held && performance.now() - _lm.firstRender > 8000)) { window.__startSettled = true; _lm.startSettled = performance.now(); } }
    // L1 (10 Nov): "Village in X.X s" on the F overlay = Play press to the first frame drawn after the opening view is fully
    // built: deferred assembly done, no zone near the player waiting or half-built, no queued job, no group waiting to batch.
    // settledAll also waits for every in-flight download (far models keep streaming, so it lands later).
    if (renderOK && !_lm.settledAll && zoneManager) {
      if (!_lm.zonesSeen) _lm.zonesSeen = _pt1;
      else if (_pt1 > _lm.zonesSeen) {
        const s = zoneManager.status();
        let halfBuilt = false; for (const z of zoneManager.zones.values()) if (z.job) { halfBuilt = true; break; }
        if (!_lm.villageReady && !s.unbuilt && !s.queue && !s.batch && !halfBuilt) { _lm.villageReady = performance.now(); _lm.villageCalls = renderer.info.render.calls; }
        if (_lm.villageReady && zoneManager.settled()) _lm.settledAll = performance.now();
      }
    }
    const _pt2 = performance.now();
    // D1 load-time probe: [start, logic ms, render ms]. Confirmed memory leak (24 Nov,
    // same bug class as placeBatch.js's __pbDbg, found in the same cycle): this ran
    // ungated in every real player's game for the whole session (`tick` is the
    // permanent RAF loop, not a load-only phase — see `requestAnimationFrame(tick)`
    // below), one entry per frame over 300ms, forever, with nothing ever clearing or
    // capping it. Its only reader (grepped all of src/ and tools/) is
    // tools/boot-profile.mjs, which only ever looks at the array's FIRST 10-15
    // entries (`.slice(0, 10)`/`.slice(0, 15)`) — and that tool's own default
    // (no-RIDE) boot-table mode loads with no `?dev=1`/`?proof=1` flag at all, so
    // this can't be gated behind a dev flag the way __pbDbg was without breaking
    // that default use. Capped at 500 entries instead (far more than any consumer
    // ever reads) so it stops growing without changing what any real reader sees.
    if (_pt2 - _pt0 > 300) { const _lf = (window.__longFrames = window.__longFrames || []); if (_lf.length < 500) _lf.push([Math.round(_pt0), Math.round(_pt1 - _pt0), Math.round(_pt2 - _pt1)]); }
    pAdd('logic', _pt1 - _pt0); pAdd('render', _pt2 - _pt1); perfProbe.frames++;
    if (!window.__dopaharScene) { window.__dopaharScene = scene; window.__dopaharRenderer = renderer; window.__dopaharCamera = camera; }
    fps.update(now);
    dbg.frame(now);
  }
  requestAnimationFrame(tick);
  _lm.mainSyncEnd = performance.now();
  loadDeferredContent(); // 26 Nov: the world assembles behind the title, inside the gate (was one frame after Play)
  THREE.DefaultLoadingManager.itemEnd('boot-hold');

  // `?proof=1` exposes the same scripted-positioning hook as `?dev=1` but turns on NONE of
  // dev mode's visible extras (no fps counter, no staging boxes, no penetration logging) —
  // the render is exactly what a normal player sees; it exists only so proof screenshots
  // (docs/shots/compare/*) can stand at a chosen spot without walking there.
  if (isDevMode() || new URLSearchParams(window.location.search).has('proof')) {
    // mount/dismount exposed for scripted collision testing (tools/*, throwaway test
    // scripts) — real player/E-key flow works too, this just avoids needing the
    // player to walk into mount range for every test case.
    // Only the two THREE classes the grounding-check tool needs, not the whole
    // namespace — assigning `THREE` itself here stops the bundler from tree-shaking
    // any unused three.js code for every visitor, not just dev-mode ones (confirmed:
    // +164KB raw / +46KB gzipped). Property access on two named classes doesn't have
    // that effect.
    window.__dopahar = {
      scene,
      ANCHORS,
      renderer,
      get composer() {
        return composer; // reassigned by setQuality() (task 2) — must read live, not a snapshot
      },
      input,
      audio,
      camera,
      player,
      camRig,
      vehicles,
      npcs: [maaNpc, halwaiNpc, dadaNpc, childNpc, teacherNpc, sisterNpc, pitajiNpc, postmanNpc, monkeyNpc, dadiNpc],
      props: [bellProp],
      interactions: {
        MAA_POSITION,
        HALWAI_NPC_POSITION,
        BELL_POSITION,
        CHARPAI_POSITION,
        TEACHER_POSITION,
        SISTER_SCHOOL_POSITION,
        INTERACTION_POINTS,
        PITAJI_POSITION,
        SACK_PILE_POSITION,
        KIRANA_POSITION,
      },
      sackCarrier,
      interactionCtx,
      isSisterFollowing: () => sisterFollowing,
      setSisterFollowing: (on) => { sisterFollowing = on; },
      dialogue,
      quest,
      QUEST_STEPS,
      freeRoam,
      startFreeRoam,
      get sideJobs() { return sideJobs; }, // dev/test only (tools/sidejobs-check.js): api.nodes holds live job state
      mount,
      dismount,
      get mountedVehicle() { return mountedVehicle; },
      sitDown,
      standUp,
      lieDown,
      standUpFromLying,
      isSitting: () => sitting,
      isLying: () => lying,
      pumpWaterMesh,
      tulsiWaterMesh,
      setQuality,
      getQuality: () => currentQuality,
      isPaused: () => paused,
      pauseMenu,
      // S7 regression-tooling hook (qa-audit.md item 4): these four are already
      // layout-aware (pt()/layoutMode() under src/layout/layout.js), so reading
      // them live here lets a test tool find the real bazaar/temple/field/school
      // anchor under WHICHEVER layout the page booted with, instead of a
      // hard-coded old-layout coordinate that silently goes stale under
      // ?layout=new. Read-only, no new behaviour.
      layoutMode: isNewLayout() ? 'new' : 'old',
      landmarks: { bazaar: { x: CHOWK_CENTER.x, z: CHOWK_CENTER.z }, temple: { x: TEMPLE_POS.x, z: TEMPLE_POS.z }, field: { x: FIELD_CENTER.x, z: FIELD_CENTER.z }, school: { x: SCHOOL_CENTER.x, z: SCHOOL_CENTER.z } },
      Box3: THREE.Box3,
      Raycaster: THREE.Raycaster,
      get zoneManager() { return zoneManager; },
      Matrix4: THREE.Matrix4,
      Vector3: THREE.Vector3,
      // For scripted feature screenshots (tools/screenshot.js) — teleport near an
      // interaction point and trigger it without needing to actually walk there.
      teleportPlayer: (x, z) => player.position.set(x, 0, z),
      interact: () => {
        if (mountedVehicle) return;
        const nearestPoint = findNearestInteraction(player.position, interactionCtx);
        if (nearestPoint) nearestPoint.onInteract(interactionCtx);
      },
      // Structural fix 3/3 (playtest) — a real "framed screenshot" capture mode.
      // Every prior acceptance screenshot this session used the player's own
      // third-person rig, which chases the player and was repeatedly unusable
      // as evidence (the player's own capsule filling the frame, a random part
      // of a vehicle in extreme close-up, the target object off-screen or tiny
      // in the distance). frameObject(name, opts) finds a named object anywhere
      // in the scene, computes its real world bounding box, and points the RAW
      // camera at its centre from a chosen angle/elevation at a distance
      // computed to fill most of the frame — bypassing camRig (frozen via
      // camRig.update = () => {} so the game's own per-frame render loop can't
      // overwrite this positioning before the screenshot is taken) and hiding
      // the player capsule entirely. unfreezeCamera() restores normal play.
      frameObject: (name, { angleDeg = 0, elevationDeg = 12, fill = 0.7 } = {}) => {
        let target = null;
        scene.traverse((o) => {
          if (o.name === name) target = o;
        });
        if (!target) return { found: false };
        const box = new THREE.Box3().setFromObject(target, true);
        if (!isFinite(box.min.x)) return { found: false };
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const radius = Math.max(size.length() / 2, 0.05);
        const vFov = THREE.MathUtils.degToRad(camera.fov);
        const dist = radius / fill / Math.tan(vFov / 2);
        const angleRad = THREE.MathUtils.degToRad(angleDeg);
        const elevRad = THREE.MathUtils.degToRad(elevationDeg);
        camera.position.set(
          center.x + dist * Math.sin(angleRad) * Math.cos(elevRad),
          center.y + dist * Math.sin(elevRad),
          center.z + dist * Math.cos(angleRad) * Math.cos(elevRad)
        );
        camera.lookAt(center);
        camera.updateProjectionMatrix();
        player.visible = false;
        if (!camRig._frameObjectOrigUpdate) camRig._frameObjectOrigUpdate = camRig.update.bind(camRig);
        camRig.update = () => {};
        return {
          found: true,
          center: { x: center.x, y: center.y, z: center.z },
          size: { x: size.x, y: size.y, z: size.z },
          distance: dist,
        };
      },
      // Free photo camera for docs/shots/compare/* (same angle as a Places V1 reference render):
      // player hidden, camera rig frozen until unfreezeCamera().
      photoCamera: ({ pos, target, fov = camera.fov }) => {
        camera.position.set(pos[0], pos[1], pos[2]);
        camera.fov = fov;
        camera.lookAt(target[0], target[1], target[2]);
        camera.updateProjectionMatrix();
        player.visible = false;
        if (!camRig._frameObjectOrigUpdate) camRig._frameObjectOrigUpdate = camRig.update.bind(camRig);
        camRig.update = () => {};
      },
      unfreezeCamera: () => {
        if (camRig._frameObjectOrigUpdate) camRig.update = camRig._frameObjectOrigUpdate;
        player.visible = true;
      },
      // Item 1e — same as frameObject() above, but unions several named
      // objects' boxes first (e.g. the tractor AND the trolley, two separate
      // top-level objects with no shared parent to frame as one) so both are
      // guaranteed fully in shot together.
      frameObjects: (names, { angleDeg = 0, elevationDeg = 12, fill = 0.7 } = {}) => {
        const box = new THREE.Box3();
        let any = false;
        for (const name of names) {
          scene.traverse((o) => {
            if (o.name !== name) return;
            const b = new THREE.Box3().setFromObject(o, true);
            if (isFinite(b.min.x)) {
              box.union(b);
              any = true;
            }
          });
        }
        if (!any) return { found: false };
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const radius = Math.max(size.length() / 2, 0.05);
        const vFov = THREE.MathUtils.degToRad(camera.fov);
        const dist = radius / fill / Math.tan(vFov / 2);
        const angleRad = THREE.MathUtils.degToRad(angleDeg);
        const elevRad = THREE.MathUtils.degToRad(elevationDeg);
        camera.position.set(
          center.x + dist * Math.sin(angleRad) * Math.cos(elevRad),
          center.y + dist * Math.sin(elevRad),
          center.z + dist * Math.cos(angleRad) * Math.cos(elevRad)
        );
        camera.lookAt(center);
        camera.updateProjectionMatrix();
        player.visible = false;
        if (!camRig._frameObjectOrigUpdate) camRig._frameObjectOrigUpdate = camRig.update.bind(camRig);
        camRig.update = () => {};
        return { found: true, center: { x: center.x, y: center.y, z: center.z }, size: { x: size.x, y: size.y, z: size.z }, distance: dist };
      },
      // Item 4 acceptance measurement — "report the minimum distance between
      // each collider pair; any negative value is a failure."
      npcRoutes: NPC_ROUTES,
      minDistanceToColliders: (pos, radius, skipDerived = false) => minSignedDistanceToColliders(pos, radius, skipDerived ? STATIC_COLLIDERS.filter((b) => !b.auto) : STATIC_COLLIDERS),
      staticColliderCount: () => STATIC_COLLIDERS.length,
      // tools/collider-audit.js — the raw box list, for auditing coverage against
      // real visual geometry (not just re-checking the boxes against themselves).
      getStaticColliders: () => STATIC_COLLIDERS.map((b) => ({ minX: b.minX, maxX: b.maxX, minZ: b.minZ, maxZ: b.maxZ, auto: !!b.auto, src: b.src })),
      // tools/trolley-corner-test.js / tools/trolley-drive-test.js — the exact
      // half-extents the collision resolver protects for the trolley (the real
      // 3.5 x 2.0 BED, same definition the bug report's own fix formula used —
      // hypot(bedLen,bedW)/2 — not the whole visual group, which also includes a
      // thin steel drawbar/hitch-eye projecting 1.2m past the bed's front edge
      // and is not part of this fix's scope). Exposed so test ground truth can't
      // silently drift from what the resolver actually promises.
      getTrolleyHalfExtents: () => ({ halfW: TROLLEY_HALF_WIDTH, halfD: TROLLEY_HALF_LENGTH }),
      // tools/regression-check.js — real-keyboard-input trolley collision tests
      // (added after the real playtest bug where the trolley had NO box at all
      // in otherVehicleBoxes(), so nothing — player, NPCs, or any other
      // vehicle — could ever detect colliding with it). These read the exact
      // same ground truth the live resolver itself uses (the trolley/looseTrolley
      // reference, TROLLEY_HALF_WIDTH/LENGTH, orientedFootprintBox,
      // orientedBoxOverlapsAnyBox, STATIC_COLLIDERS) rather than re-deriving
      // anything that could silently drift from what the game actually does.
      currentTrolley: () => {
        const owningTractor = vehicles.find((v) => v.trolley);
        const trolley = (owningTractor && owningTractor.trolley) || looseTrolley;
        if (!trolley) return null;
        return { x: trolley.group.position.x, z: trolley.group.position.z, yaw: trolley.group.rotation.y, attached: trolley.attached };
      },
      // Depth-based (not a strict boolean — see orientedBoxWorstClearance()'s
      // own doc comment for why a strict "any overlap" boolean flags ordinary
      // resting/grazing contact as a false positive, the first version of
      // this tried and caught by tools/regression-check.js's own test).
      trolleyWallClearance: () => {
        const owningTractor = vehicles.find((v) => v.trolley);
        const trolley = (owningTractor && owningTractor.trolley) || looseTrolley;
        if (!trolley) return Infinity;
        return orientedBoxWorstClearance(trolley.group.position.x, trolley.group.position.z, trolley.group.rotation.y, TROLLEY_HALF_WIDTH, TROLLEY_HALF_LENGTH, STATIC_COLLIDERS);
      },
      playerDistanceToTrolley: () => {
        const owningTractor = vehicles.find((v) => v.trolley);
        const trolley = (owningTractor && owningTractor.trolley) || looseTrolley;
        if (!trolley) return Infinity;
        const box = orientedFootprintBox(trolley.group.position.x, trolley.group.position.z, trolley.group.rotation.y, TROLLEY_HALF_WIDTH, TROLLEY_HALF_LENGTH);
        return minSignedDistanceToColliders(player.position, PLAYER_COLLISION_RADIUS, [box]);
      },
      // Signed clearance between ANOTHER vehicle's real oriented body (e.g. the
      // tractor once it no longer owns this trolley, after a real detach) and
      // the trolley's real footprint right now — exact, using the tractor's
      // own real p.body.w/2, p.body.d/2 half-extents, the same ones
      // resolveOrientedMove() itself resolves against (see the mountedVehicle
      // branch above). Negative = penetrating by that depth, positive = clear
      // by that margin — same convention as playerDistanceToTrolley()/
      // minSignedDistanceToColliders(), so a test can apply the same small
      // tolerance (an iterative push-out resolver only ever converges to
      // approximately, not exactly, zero clearance — a strict boolean overlap
      // test flags normal resting contact as a false "penetration").
      vehicleClearanceToTrolley: (kind) => {
        const v = vehicles.find((v) => v.preset.kind === kind);
        if (!v) return Infinity;
        const owningTractor = vehicles.find((v) => v.trolley);
        const trolley = (owningTractor && owningTractor.trolley) || looseTrolley;
        if (!trolley) return Infinity;
        const box = orientedFootprintBox(trolley.group.position.x, trolley.group.position.z, trolley.group.rotation.y, TROLLEY_HALF_WIDTH, TROLLEY_HALF_LENGTH);
        return orientedBoxClearance(v.group.position.x, v.group.position.z, v.group.rotation.y, v.preset.body.w / 2, v.preset.body.d / 2, box);
      },
      // tools/collider-audit.js / tools/trolley-drive-test.js — real per-building
      // footprints captured from geometry just before the static merge (see
      // loadDeferredContent()).
      getBuildingFootprints: () => buildingFootprints,
      getPreMergeColliderCount: () => preMergeColliderCount,
      // tools/trolley-drive-test.js — places a vehicle (and, for a tractor with an
      // attached trolley, snaps the trolley back to its rest position behind it)
      // without needing a real mount/drive-there flow.
      teleportVehicle: (kind, x, z, yaw = 0) => {
        const v = vehicles.find((v) => v.preset.kind === kind);
        if (!v) return false;
        v.group.position.set(x, 0, z);
        v.group.rotation.y = yaw;
        v.speed = 0;
        if (v.trolley) return v.attachTrolley(v.trolley); // false = the trolley's rest spot is blocked, so it was NOT snapped behind the tractor
        return true;
      },
      // tools/trolley-drive-test.js — a deterministic, fixed-dt single step of
      // EXACTLY the tractor+trolley physics the real per-frame loop above runs
      // (mountedVehicle branch, lines ~1080-1142): vehicle.update() ->
      // resolveMove() -> trolley.updateYawHinge()/hitchTargetPosition() ->
      // resolveTowedMove() -> shortfall-pulls-tractor-back. Calls the same
      // movement.js/vehicles.js functions untouched, just without the
      // mount/UI/audio/attach-prompt bookkeeping around them, so the test can
      // step frame-by-frame with a fixed dt instead of depending on real
      // wall-clock frame pacing.
      isPaused: () => ({ paused, modalFrozen, started }), // dev hook: the side-jobs check reads this when a job's update seems not to run
      stepTractorTrolleyPhysics: (dt = 1 / 60, throttleZ = -1, steerX = 0) => {
        const vehicle = vehicles.find((v) => v.preset.kind === 'tractor');
        if (!vehicle) return null;
        vehicle.update(dt, { moveZ: throttleZ, moveX: steerX });
        const p = vehicle.preset;
        // Mirrors the real loop's tractor-resolution exactly (see the
        // mountedVehicle branch above) — oriented box, not a circle.
        resolveOrientedMove(vehicle.group.position, vehicle.group.rotation.y, vehicle.pendingDx, vehicle.pendingDz, p.body.w / 2, p.body.d / 2, otherVehicleBoxes(vehicle));
        vehicle.group.position.x = THREE.MathUtils.clamp(vehicle.group.position.x, -GROUND_HALF_EXTENT, GROUND_HALF_X);
        vehicle.group.position.z = THREE.MathUtils.clamp(vehicle.group.position.z, -GROUND_HALF_Z, GROUND_HALF_Z);
        if (vehicle.trolley && vehicle.trolley.attached) {
          const trolley = vehicle.trolley;
          const trolleyPrevX = trolley.group.position.x;
          const trolleyPrevZ = trolley.group.position.z;
          trolley.updateYawHinge(dt, vehicle);
          const target = trolley.hitchTargetPosition(vehicle);
          const { shortfallX, shortfallZ } = resolveTowedMove(trolley.group.position, trolley.group.rotation.y, target, TROLLEY_HALF_WIDTH, TROLLEY_HALF_LENGTH, otherVehicleBoxes(vehicle));
          if (Math.abs(shortfallX) > 1e-4 || Math.abs(shortfallZ) > 1e-4) {
            vehicle.group.position.x -= shortfallX;
            vehicle.group.position.z -= shortfallZ;
            resolveOrientedCollisions(vehicle.group.position, vehicle.group.rotation.y, p.body.w / 2, p.body.d / 2, otherVehicleBoxes(vehicle));
            vehicle.speed = 0;
          }
          trolley.finishMoveStep(dt, trolleyPrevX, trolleyPrevZ);
        }
        return { x: vehicle.group.position.x, z: vehicle.group.position.z, speed: vehicle.speed };
      },
      // tools/world-validator.js (check 6 — reachability) — a deterministic,
      // fixed-dt single step of the on-foot player's REAL movement resolver
      // (resolveMove -> clamp -> groundHeightAt, exactly the `else` branch of
      // the real per-frame input handler above, minus UI/audio bookkeeping —
      // same pattern as stepTractorTrolleyPhysics). Takes a world-space
      // direction directly (not camera-relative input), since the caller
      // computes "which way is the target" itself each step — local Vector3s,
      // not the shared module-level forward/right/moveDir the real per-frame
      // loop also uses, so this can't race with a real rAF tick running
      // concurrently (harmless either way since no real key is held during a
      // validator run, but cheap to keep fully isolated).
      stepPlayerMove: (dt, dirX, dirZ) => {
        const len = Math.hypot(dirX, dirZ);
        const nx = len > 1e-6 ? dirX / len : 0;
        const nz = len > 1e-6 ? dirZ / len : 0;
        movePlayerBy(nx * MOVE_SPEED * dt, nz * MOVE_SPEED * dt);
        return { x: player.position.x, z: player.position.z };
      },
      // tools/cycle-course.mjs — fixed-dt steps of the SAME stepCycle() the frame loop rides with, plus its state.
      stepCycle: (dt, pedal, steer, sprint = false) => {
        const r = stepCycle(dt, pedal, steer, sprint);
        playerCycle.update(dt, true, Math.sin(cycleHeading), Math.cos(cycleHeading), { pedalling: pedal > 0.1, heading: cycleHeading, speed: cycleSpeed, bar: cycleBar }); // lean / wheel contact, as the frame loop does
        return r;
      },
      setCycle: ({ x, z, heading = cycleHeading, speed = 0 } = {}) => { if (x !== undefined) player.position.set(x, groundHeightAt(x, z, 0), z); cycleHeading = heading; cycleSpeed = speed; cycleBar = 0; onCycle = true; },
      cycleState: () => ({ x: player.position.x, y: player.position.y, z: player.position.z, heading: cycleHeading, speed: cycleSpeed, bar: cycleBar, yawRate: cycleYawRate, wallHits: cycleWallHits, lean: playerCycle.lean, camYaw: camRig.yaw }),
      cycleHalfExtents: { halfW: CYCLE_HALF_W, halfL: CYCLE_HALF_L },
      roadLines: () => allRoadLines().map((l) => ({ id: l.id, w: l.w, kind: l.kind, pts: l.pts })),
      // tools/collision-test.js — what the collision test needs beyond the hooks above.
      playerRadius: PLAYER_COLLISION_RADIUS,
      siteSlotInfo: slotInfo,
      isPlaceSite,
      places: PLACES,
      assetSlotTable: () => Array.from(assetSlots.slots.values()).map((s) => ({ name: s.name, dimensions: s.dimensions, exact: s.exact })),
      autoBodyRadius: AUTO_BODY_RADIUS,
      colliderStats,
      getWalkableAreas: () => [...lastCarves, ...WALKABLE_RECTS],
      groundHalfExtent: GROUND_HALF_EXTENT,
      groundHalfX: GROUND_HALF_X,
      groundHalfZ: GROUND_HALF_Z,
      isBlockedAt: (x, z, r) => positionBlocked({ x, z }, r, otherVehicleBoxes(null)),
      rebuildColliders: () => initStaticColliders(scene),
      setStaticColliders: (boxes) => setStaticColliders(boxes),
      resolveMove: (pos, dx, dz, radius) => resolveMove(pos, dx, dz, radius, otherVehicleBoxes(null)),
      getDynamicBoxes: () => otherVehicleBoxes(null),
      getVehicleSolids: () => vehicles.map((v) => ({ kind: v.preset.kind, boxes: vehicleSolidBoxes(v), assembly: v.preset.assembly || null })),
      getVehicleFootprints: () => vehicles.map((v) => ({ kind: v.preset.kind, x: v.group.position.x, z: v.group.position.z, yaw: v.group.rotation.y, halfW: v.preset.body.w / 2, halfD: v.preset.body.d / 2 })),
      // Bike/cart step, mirroring the mounted-vehicle branch of the real loop (circle resolve, speed zeroed on a block).
      stepVehicle: (kind, dt = 1 / 60, throttleZ = -1, steerX = 0) => {
        if (kind === 'tractor') return window.__dopahar.stepTractorTrolleyPhysics(dt, throttleZ, steerX);
        const vehicle = vehicles.find((v) => v.preset.kind === kind);
        if (!vehicle) return null;
        vehicle.update(dt, { moveZ: throttleZ, moveX: steerX });
        moveSmallVehicle(vehicle, vehicle.pendingDx, vehicle.pendingDz);
        vehicle.group.position.x = THREE.MathUtils.clamp(vehicle.group.position.x, -GROUND_HALF_EXTENT, GROUND_HALF_X);
        vehicle.group.position.z = THREE.MathUtils.clamp(vehicle.group.position.z, -GROUND_HALF_Z, GROUND_HALF_Z);
        return { x: vehicle.group.position.x, z: vehicle.group.position.z, speed: vehicle.speed, yaw: vehicle.group.rotation.y };
      },
    };
  }
}

main();
