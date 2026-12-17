import { previewRGBA } from './readback.js';
import { avatarMotionEntry, resolveAvatarLibraryMotion } from '../avatar-motion-library.js';
import type { FaceUniforms } from './human/face.js';
import { retargetAvatarMotion } from '../avatar-motion.js';
import type { AvatarExpression } from '../avatar-expression.js';
import {
  AnimationMixer,
  RenderTarget,
  UnsignedByteType,
  SRGBColorSpace,
  BufferAttribute,
  Group,
  BufferGeometry,
  Color,
  DirectionalLight,
  Euler,
  GridHelper,
  HemisphereLight,
  InstancedMesh,
  LineBasicMaterial,
  Line,
  LineSegments,
  LoopRepeat,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshBasicNodeMaterial,
  MeshNormalMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Scene,
  ShadowMaterial,
  SphereGeometry,
  TSL,
  Timer,
  Vector3,
  WebGPURenderer,
  type AnimationAction,
  type AnimationClip,
  type Bone,
  type Material,
  type Node,
  type Object3D,
  type SkinnedMesh,
} from 'three/webgpu';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MUSCLE_GROUPS, MUSCLE_ZONE_COLORS, checkCharacterContract, FACE_LANDMARK_NAMES, featurePoints, landmarkPoint, recipeLook, summarizeCharacterContract, wornGarments, faceAt, type OutfitSlot, type BodySize, type CharacterContractSummary, type CharacterRecipe, type CharacterShape } from '@genvr/contracts';
import {
  CORE_ANIMATIONS,
  findBody,
  isItemBodyId,
  type AvatarBody,
  type BodyJoint,
} from '@genvr/core-library';
import type { RigBone } from '@genvr/core-library';
import { clipTilt, createGenvrAvatar, fixedClip, type GenvrAvatar } from '../avatar.js';
import { FACE_DIRECTIONS, ViewCube, type ViewFace } from '../view-cube.js';
import { exportGlb, exportTree, type ExportCount, type ExportOptions } from './character-export.js';
import { boneRoles, shapedBody, shapeSkin, type BoneRole, type ShapeBone, type ShapeOutput } from './shape.js';
import { measureBody, type BodyMeasurements } from './measure.js';
import { sculptFace, type FaceAnchor, type FaceFrame } from './face-sculpt.js';
import { hairCards, ownHairMaterials } from './hair-cards.js';
import { disposeHair, hairObject } from './hair-mesh.js';
import { makeClothes, type ClothTube } from './clothes.js';
import { clothesObject, disposeClothes } from './clothes-mesh.js';
import { paintIsPlain, skinPainter, type SkinPaint, type SkinPainter } from './skin-paint.js';
import { startMusclePaint, type MusclePaintMode } from './muscle-paint-mode.js';
import type { MusclePaint } from './human/paint.js';
import { armsOnlyIndex, viewModeSetup, type CharacterShading, type CharacterViewMode } from './view-modes.js';

/** What the editor shows about the character now. */
export interface CharacterStageInfo {
  /** The body asked for, and whether it is drawn (a mesh body shows Classic while its model loads). */
  body: string;
  ready: boolean;
  faces: number;
  /** Quads of a body made of quads (our generated body); 0 for triangle bodies. */
  quads: number;
  vertices: number;
  bones: number;
  /** Standing height at rest (m). */
  height: number;
  clip: string | null;
  expression: AvatarExpression;
  expressionSupported: boolean;
  mouth: import('@genvr/contracts').MouthShape;
  /** What this body can do in the editor (CHARACTER-CONTRACT): 52 joints, face shapes, how it speaks. */
  contract: CharacterContractSummary;
  backend: 'WebGPU' | 'WebGL';
  /** Body measurements in metres (board A31), read from the shaped body; empty while it loads. */
  sizes: Partial<Record<BodySize, number>>;
}

export interface CharacterStageColors {
  /** Bone lines and wire (the page's ink). */
  line: string;
  /** Floor grid lines. */
  grid: string;
}

export interface CharacterStage {
  readonly info: CharacterStageInfo;
  /** Every clip the character can play (Core moves and emotes), by name. */
  readonly clips: readonly string[];
  setRecipe(recipe: CharacterRecipe): void;
  setViewMode(mode: CharacterViewMode): void;
  /** In the muscle and fat views: show one muscle group or fat region (1 + its index), 0 for all. */
  setAnatomyFocus(muscle: number, fat: number): void;
  setShading(shading: CharacterShading): void;
  setGrid(on: boolean): void;
  /** First person: turn the upper arms forward so idle hands come into view. */
  setHandsUp(on: boolean): void;
  setColors(colors: CharacterStageColors): void;
  /** Plays a clip in a loop (the editor previews every move in a loop). */
  play(clip: string): void;
  presentAnimation(id: string): boolean;
  setMouth(shape: import('@genvr/contracts').MouthShape): void;
  presentExpression(expression: AvatarExpression): boolean;
  importAvatarMotion(id: string, data: ArrayBuffer): Promise<boolean>;
  /** Board M20: a motion of the registered motion library (`id`), ready to play under another name (`as`, the Lab's key). */
  loadLibraryMotion(id: string, as: string): Promise<boolean>;
  setPaused(paused: boolean): void;
  /** Shows the playing clip at this time (seconds, looped): a host that drives the clock (the motion lab) pauses the stage and calls this every frame. */
  setClipTime(seconds: number): void;
  /**
   * Board M20: a second, see-through body of the same character playing another clip on the same clock (the motion
   * lab's Compare): `beside` stands it next to the character, `over` puts it on the character. Null removes it.
   */
  setCompanion(companion: { clip: string; place: 'beside' | 'over' } | null): void;
  /**
   * Holds the character in one pose (the motion lab's Pose mode, board M11): turns per joint as Euler XYZ degrees from
   * rest, as the clips store them (the rig bones, and fingers by their own names), and a hips offset in metres. Null
   * goes back to the playing clip.
   */
  setHeldPose(pose: { bones: Readonly<Record<string, readonly number[]>>; root: readonly number[] } | null): void;
  /**
   * Board A24 playback: speed (0.1..3) and backwards for the playing move; `time` and `duration` of the move in
   * seconds (where it is now).
   */
  setPlayback(speed: number, reverse: boolean): void;
  playback(): { move: string | null; speed: number; reverse: boolean; paused: boolean; time: number; duration: number };
  /**
   * Board A24 Keep this frame: every bone's turn as drawn now (by joint name, prefix taken off), where the hips are,
   * the face shown, and the move and time it came from.
   */
  keepFrame(): { frame: { bones: Record<string, [number, number, number, number]>; root: [number, number, number] }; face: AvatarExpression; move: string | null; time: number };
  /** Holds the character in a kept frame (bones missing on this body stay as they are); null goes back to the move. */
  setKeptFrame(frame: { bones: Readonly<Record<string, readonly number[]>>; root: readonly number[] } | null): void;
  /** Where joints of the drawn character are (world metres), by joint name (`RightHand`). */
  jointPositions(names: readonly string[]): Record<string, [number, number, number]>;
  /** World points to pixels in the stage's container (null: behind the camera). */
  project(points: ReadonlyArray<readonly number[]>): Array<[number, number] | null>;
  /** A pixel in the container to the world point on the plane that faces the camera through `through`. */
  unproject(x: number, y: number, through: readonly number[]): [number, number, number];
  /** Manual eyelid inspection: null restores automatic blinking. */
  setEyeClosure(amount: number | null): void;
  /** `turn`: degrees the camera goes round the character (90 its left side, 180 its back). */
  capturePreview(options?: {width:number;height:number;framing:'full'|'bust'|'face';anchor?:number;turn?:number}): Promise<string>;
  /** Board A25 Export character: the character as one GLB in its rest pose, and what is in it. The stage is not changed. */
  exportModel(options: ExportOptions): Promise<{ glb: ArrayBuffer; count: ExportCount }>;
  setEnvironment(environment: Object3D | null): void;
  frameAvatar(framing: 'full' | 'bust' | 'face', horizontalAnchor?: number): void;
  resetView(): void;
  /** Close-up on the face from the front (face work: eyes, mouth, lines). */
  focusFace(): void;
  lookFrom(face: ViewFace): void;
  /**
   * Put the camera on an orbit round what it looks at (the motion lab shows the course ahead): `azimuth` degrees
   * from +z toward +x, `elevation` degrees above the ground, `distance` metres.
   */
  setOrbit(azimuth: number, elevation: number, distance: number): void;
  /** Turn the camera round what it looks at (degrees, + to the right) or move it closer (factor < 1) / further (> 1). */
  turnView(degrees: number): void;
  zoomView(factor: number): void;
  onChange(listener: (info: CharacterStageInfo) => void): () => void;
  /** Board A31: the sizes the body would have at another shape, without drawing it (fitting a typed size). */
  measureShape(shape: CharacterShape): Partial<Record<BodySize, number>>;
  /** Board A31 Show tapes: tapes and rulers on the body and a height ruler beside it; `focus` is drawn brighter. */
  setTapes(on: boolean, focus?: BodySize | null): void;
  /**
   * Face points now (boards A35/A36): each point (and its mirror) on the drawn face in world space, and the head's
   * frame; null on a body without a face to shape.
   */
  facePoints(): { frame: FaceFrame; points: Array<Omit<FaceAnchor, 'base' | 'at' | 'of'> & { world: [number, number, number] }> } | null;
  /**
   * A drag on the stage as a move of a face point, in head heights along the head's own axes (across, up, out of the
   * face): across the screen from `from` to `to` (pixels), or out of the face with `depth` (Shift).
   */
  faceDrag(world: readonly number[], from: readonly [number, number], to: readonly [number, number], depth: boolean): [number, number, number];
  /** Face-shape weights shown on the face over the clip (expression tries, blink, gaze); null for none. */
  setFaceShapes(weights: Readonly<Record<string, number>> | null): void;
  /** Shows every named face point (not only the moved ones) in `facePoints` while the Points view is open. */
  setFaceMarks(on: boolean): void;
  /** Where a screen point (pixels) falls on the face, in the head's frame (u across, v up); null off the face. */
  faceSpot(x: number, y: number): { u: number; v: number } | null;
  /**
   * How skin, eyes and makeup reach this body (board A21): `texture` repaints a mesh body's own picture, `generated`
   * sets our generated body's colours (skin, eyes), `blocks` paints a block body's skin, `none` while nothing is drawn.
   * `painted` is false when a texture body had no face the painter could find.
   */
  skinPaint(): { kind: 'texture' | 'generated' | 'blocks' | 'none'; painted: boolean | null };
  /**
   * What hair the body takes (board A22): `cards` for a mesh body with a head (styles grown by us), `generated` for
   * our own body (its fitted hair, brows and beards), `colour` for a block body; `grown` is false when no head was
   * found for the cards.
   */
  /**
   * What clothes the body takes (board A23): `made` for a mesh body (garments made from it), `colours` for a block
   * body (top, bottom and shoes colours), `generated` for our own body (not yet); slots that could not be made.
   */
  /**
   * The fit check (board A23): plays Idle, Walk and Wave in steps and finds where knees, ankles or hands go through
   * a long garment (skirt, coat, thobe); garments made from the skin always follow it.
   */
  checkFit(): Array<{ move: string; fits: boolean; spots: string[] }>;
  clothesKind(): { kind: 'made' | 'colours' | 'generated' | 'none'; missing: Array<{ slot: OutfitSlot; reason: string }> };
  hairKind(): { kind: 'cards' | 'generated' | 'colour' | 'none'; grown: boolean | null; ownHair: boolean; fromOwn?: boolean };
  /**
   * The muscle paint tool (generated bodies): the character is replaced by the default boy, static, to paint
   * muscles on; `stopPaint` brings the character back.
   */
  startPaint(paint: MusclePaint): Promise<MusclePaintMode>;
  stopPaint(): void;
  dispose(): void;
}

const FINGER_JOINT = /^(Left|Right)Hand(Thumb|Index|Middle|Ring|Pinky)\d$/;
const CORE_ANIMATED =
  /^(Hips|Spine|Spine1|Spine2|Neck|Head|(Left|Right)(UpLeg|Leg|Foot|ToeBase|Shoulder|Arm|ForeArm|Hand))$/;

/** Data about one drawn mesh that every reshape starts from (the mesh as the avatar made it). */
interface Base {
  mesh: SkinnedMesh;
  body: AvatarBody;
  roles: BoneRole[];
  bones: ShapeBone[];
  source: BufferGeometry;
  owned: BufferGeometry;
  arms: BufferGeometry;
  /** Quad edges only (bodies made of quads): the wireframe shows the quads, not their diagonals. */
  quadWire: BufferGeometry | null;
  material: Material | Material[];
  hasModel: boolean;
}

/** The body drawn now, rebuilt from its skeleton (works for Genvr's bodies and uploaded ones alike). */
function bodyOf(avatar: GenvrAvatar): AvatarBody {
  const id = avatar.body;
  const core = isItemBodyId(id) ? null : findBody(id);
  const prefix = core?.bonePrefix ?? 'mixamorig';
  const bones = avatar.skeleton.bones;
  const name = (bone: Bone) => (bone.name.startsWith(prefix) ? bone.name.slice(prefix.length) : bone.name);
  const world = new Map<Bone, Vector3>();
  const joints: BodyJoint[] = bones.map((bone) => {
    const parent = (bone.parent as Bone | null)?.isBone ? (bone.parent as Bone) : null;
    const at = bone.position.clone().add(parent ? (world.get(parent) ?? new Vector3()) : new Vector3());
    world.set(bone, at);
    return { name: name(bone), parent: parent ? name(parent) : null, at: [at.x, at.y, at.z] };
  });
  if (core) return { ...core, joints };
  const animation: Record<string, readonly RigBone[]> = {};
  for (const joint of joints)
    if (CORE_ANIMATED.test(joint.name)) animation[joint.name] = [joint.name as RigBone];
  return {
    ...findBody('starter'),
    id,
    bonePrefix: prefix,
    joints,
    animation,
    parts: [],
    fit: {},
  };
}

/**
 * The character editor's stage (CHAR-01): one character on a calm floor, with the editor's view modes, shaping and
 * clips. Uses the game's own avatar (`createGenvrAvatar`), so every body, clip and spring looks as in play.
 */
export async function createCharacterStage({
  container,
  recipe: firstRecipe,
  colors: firstColors = { line: '#0a0a0a', grid: '#a1a1aa' },
  viewCube: showCube = true,
  forceWebGL = false,
}: {
  container: HTMLElement;
  recipe: CharacterRecipe;
  colors?: CharacterStageColors;
  viewCube?: boolean;
  forceWebGL?: boolean;
}): Promise<CharacterStage> {
  let disposed=false;
  let eyeClosure = -1;
  let face: { frame: FaceFrame; anchors: FaceAnchor[]; bone: number } | null = null;
  let faceShapes: Readonly<Record<string, number>> | null = null;
  let faceMarks = false;
  const faceShapeKeys = new Set<string>();
  let currentExpression: AvatarExpression = 'neutral';
  const renderer = new WebGPURenderer({ antialias: true, alpha: true, forceWebGL });
  await renderer.init();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth, Math.max(1, container.clientHeight));
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.touchAction = 'none';
  container.appendChild(renderer.domElement);
  const backend: 'WebGPU' | 'WebGL' = (renderer.backend as { isWebGLBackend?: boolean }).isWebGLBackend
    ? 'WebGL'
    : 'WebGPU';

  const scene = new Scene();
  let environment: Object3D | null = null;
  let portraitSize:{width:number;height:number}|null=null;
  let portraitAnchor=.5;
  let portrait: 'full' | 'bust' | 'face' | null = null;
  scene.add(new HemisphereLight(0xffffff, 0x8c8c8c, 1.6));
  const sun = new DirectionalLight(0xffffff, 2.2);
  sun.position.set(2.5, 5, 3.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = .008;
  sun.shadow.bias = -.00015;
  Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 3, bottom: -1, far: 15 });
  scene.add(sun);
  const fill = new DirectionalLight(0xffffff, 0.6);
  fill.position.set(-3, 2, -2);
  scene.add(fill);
  const floor = new Mesh(new PlaneGeometry(12, 12), new ShadowMaterial({ opacity: 0.18 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  let grid = new GridHelper(6, 24, firstColors.grid, firstColors.grid);
  (grid.material as Material).transparent = true;
  (grid.material as Material).opacity = 0.35;
  scene.add(grid);

  const camera = new PerspectiveCamera(
    32,
    container.clientWidth / Math.max(1, container.clientHeight),
    0.01,
    100,
  );
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.minDistance = 0.6;
  controls.maxDistance = 12;

  // View materials (shared by every body; skinning works with any material).
  const clay = new MeshStandardMaterial({ color: 0xc8c8c8, roughness: 0.85, metalness: 0 });
  const ghost = new MeshStandardMaterial({
    color: 0xc8c8c8,
    roughness: 0.9,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const wire = new MeshBasicMaterial({ color: new Color(firstColors.line), wireframe: true });
  const normals = new MeshNormalMaterial();
  // Muscle and fat views (owner): the mesh lines, red where muscle grows, or yellow where fat does, one at a time.
  const anatomyLine = TSL.uniform(new Color(firstColors.line));
  // The one muscle group or fat region shown (1 + its index in the contracts' lists), 0 for all of them.
  const muscleFocus = TSL.uniform(0);
  const fatFocus = TSL.uniform(0);
  // Each muscle zone in its own colour (contracts MUSCLE_ZONE_COLORS, by zone id); fat in yellow.
  const zoneColors = TSL.uniformArray(
    [new Color(0xf2c230), ...MUSCLE_GROUPS.map((zone) => new Color(MUSCLE_ZONE_COLORS[zone]))],
    'color',
  );
  const anatomyView = (map: string, part: string, focus: typeof muscleFocus, zoned: boolean) => {
    const { attribute, float, mix, smoothstep, step } = TSL;
    const material = new MeshBasicNodeMaterial({ wireframe: true });
    // The colour grows with how much grows there: faint at the edges, full where a muscle (or fat) is thickest.
    const amount = smoothstep(float(0.04), float(0.45), attribute(map, 'float'));
    const id = attribute(part, 'float');
    const chosen = TSL.varying(float(1).sub(step(float(0.5), focus.sub(id).abs()).mul(step(float(0.5), focus))));
    // three's TSL types lose the array's colour type on element().
    // Each corner takes its zone's colour in the vertex stage, so a quad between two zones blends their two colours
    // (an interpolated zone number picked a third zone's colour inside the quad).
    const tint = TSL.varying(
      zoneColors.element((zoned ? id : float(0)).toInt()) as unknown as Node<'color'>,
      `zone${zoned ? 'Muscle' : 'Fat'}Colour`,
    ) as unknown as Node<'color'>;
    material.colorNode = mix(anatomyLine, tint, amount.mul(chosen));
    return material;
  };
  const muscleView = anatomyView('muscleMap', 'muscleGroup', muscleFocus, true);
  const fatView = anatomyView('fatMap', 'fatRegion', fatFocus, false);

  // Bones drawn on top: a line to each parent and a dot per joint.
  const boneLines = new LineSegments(
    new BufferGeometry(),
    new LineBasicMaterial({ color: new Color(firstColors.line), depthTest: false, transparent: true }),
  );
  boneLines.renderOrder = 10;
  boneLines.frustumCulled = false;
  scene.add(boneLines);
  let jointDots: InstancedMesh | null = null;
  const dotMaterial = new MeshBasicMaterial({
    color: new Color(firstColors.line),
    depthTest: false,
    transparent: true,
  });

  let recipe = firstRecipe;
  let mode: CharacterViewMode = 'normal';
  let shading: CharacterShading = 'smooth';
  let handsUp = true;
  let paused = false;
  let base: Base | null = null;
  const sourceColors = new WeakMap<Material, Color>();
  let height = 1.8;
  let clips: AnimationClip[] = [];
  let clipName = recipe.animations.idle;
  const listeners = new Set<(info: CharacterStageInfo) => void>();

  const lookOf = (next: CharacterRecipe) => ({ ...recipeLook(next), wear: [] as string[] });
  const avatar = createGenvrAvatar(lookOf(recipe), { onBodyReady: () => refresh() });
  avatar.root.traverse((object) => {
    object.castShadow = true;
  });
  scene.add(avatar.root);
  const mixer = new AnimationMixer(avatar.root);
  let action: AnimationAction | null = null;
  type Companion = { avatar: GenvrAvatar; mixer: AnimationMixer; action: AnimationAction | null; clip: string; place: 'beside' | 'over'; materials: Array<[Mesh, Material | Material[], Material[]]>; seeThrough: () => void };
  let companion: Companion | null = null;
  const COMPANION_GAP = 0.9;
  const dropCompanion = () => {
    if (!companion) return;
    companion.mixer.stopAllAction(); companion.mixer.uncacheRoot(companion.avatar.root);
    for (const [mesh, original, made] of companion.materials) { mesh.material = original; for (const one of made) one.dispose(); }
    scene.remove(companion.avatar.root); companion.avatar.dispose(); companion = null;
  };
  /** Plays the companion's clip from the main clip's time, so both start together. */
  const startCompanion = () => {
    if (!companion) return;
    const clip = clips.find((entry) => entry.name === companion!.clip);
    companion.mixer.stopAllAction(); companion.mixer.uncacheRoot(companion.avatar.root); companion.action = null;
    if (!clip) return;
    companion.avatar.pose.rotation.x = clipTilt(clip.name);
    companion.action = companion.mixer.clipAction(clip);
    companion.action.setLoop(LoopRepeat, Infinity); companion.action.play();
    companion.action.time = (action?.time ?? 0) % Math.max(clip.duration, 1e-3);
    companion.mixer.update(0);
  };
  const makeCompanion = (clip: string, place: 'beside' | 'over') => {
    dropCompanion();
    const materials: Companion['materials'] = [];
    const madeSee = new WeakSet<Material>();
    // See-through and cyan, also for meshes a body brings when its model finishes loading.
    const seeThrough = (root: Object3D) => root.traverse((object) => {
      const mesh = object as Mesh;
      if (!mesh.isMesh || (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).every((one) => madeSee.has(one))) return;
      mesh.castShadow = false;
      const original = mesh.material, list = (Array.isArray(original) ? original : [original]).map((one) => {
        // Flat cyan without the body's own texture, so it reads as the reference and not as a second character.
        const see = one.clone() as Material & { color?: Color; map?: unknown };
        see.transparent = true; see.opacity = 0.4; see.depthWrite = false;
        see.color?.set(0x67e8f9);
        if (see.map) see.map = null;
        madeSee.add(see);
        return see;
      });
      mesh.material = Array.isArray(original) ? list : list[0]!;
      materials.push([mesh, original, list]);
    });
    const made = createGenvrAvatar(lookOf(recipe), { onBodyReady: () => { seeThrough(made.root); if (companion?.avatar === made) startCompanion(); } });
    seeThrough(made.root);
    made.root.position.x = place === 'beside' ? COMPANION_GAP : 0;
    scene.add(made.root);
    companion = { avatar: made, mixer: new AnimationMixer(made.root), action: null, clip, place, materials, seeThrough: () => seeThrough(made.root) };
    startCompanion();
  };

  /** Takes a freshly made mesh (another body, or new colours) as the start of every reshape. */
  const capture = () => {
    const mesh = avatar.mesh;
    const skeleton = mesh.skeleton;
    const keepBones = base && base.mesh === mesh ? base.bones : null;
    const keepBody = base && base.mesh === mesh ? base.body : null;
    const body = keepBody ?? bodyOf(avatar);
    const roles = boneRoles(body);
    const bones: ShapeBone[] =
      keepBones ??
      skeleton.bones.map((bone, i) => ({
        parent: skeleton.bones.indexOf(bone.parent as Bone),
        bind: skeleton.boneInverses[i]!.clone().invert(),
        rest: bone.position.clone(),
        role: roles[i] ?? 'other',
        name: bone.name,
      }));
    // The old copies are no longer drawn (the avatar may have disposed the owned one already).
    if (base) {
      base.owned.dispose();
      base.arms.dispose();
      base.quadWire?.dispose();
    }
    const source = mesh.geometry;
    const owned = source.clone();
    const skinIndex = owned.getAttribute('skinIndex');
    const skinWeight = owned.getAttribute('skinWeight');
    const arms = new BufferGeometry();
    for (const [key, attribute] of Object.entries(owned.attributes)) arms.setAttribute(key, attribute);
    arms.morphAttributes = owned.morphAttributes;
    arms.morphTargetsRelative = owned.morphTargetsRelative;
    arms.setIndex(
      new BufferAttribute(
        armsOnlyIndex(
          owned.index?.array ?? null,
          owned.getAttribute('position').count,
          skinIndex.array,
          skinWeight.array,
          roles,
        ),
        1,
      ),
    );
    const quadEdges = source.userData.quadEdges as Uint32Array | Uint16Array | undefined;
    let quadWire: BufferGeometry | null = null;
    if (quadEdges) {
      quadWire = new BufferGeometry();
      for (const [key, attribute] of Object.entries(owned.attributes)) quadWire.setAttribute(key, attribute);
      quadWire.setIndex(new BufferAttribute(quadEdges, 1));
    }
    const material =
      base && base.mesh === mesh && base.material !== mesh.material
        ? base.material
        : mesh.material;
    base = {
      mesh,
      body,
      roles,
      bones,
      source,
      owned,
      arms,
      quadWire,
      material,
      hasModel: Boolean(mesh.userData.ownMaterial),
    };
    // Joint dots for this skeleton.
    if (jointDots) {
      scene.remove(jointDots);
      jointDots.geometry.dispose();
    }
    jointDots = new InstancedMesh(new SphereGeometry(0.013, 10, 8), dotMaterial, skeleton.bones.length);
    jointDots.renderOrder = 11;
    jointDots.frustumCulled = false;
    scene.add(jointDots);
    const pairs = skeleton.bones.filter((bone) => (bone.parent as Bone | null)?.isBone).length;
    boneLines.geometry.dispose();
    boneLines.geometry = new BufferGeometry();
    boneLines.geometry.setAttribute('position', new BufferAttribute(new Float32Array(pairs * 6), 3));
  };

  /** Applies the recipe's shape to the drawn mesh and rebuilds its clips. */
  const reshape = () => {
    if (!base) return;
    const mesh = base.mesh;
    const skeleton = mesh.skeleton;
    const position = base.source.getAttribute('position');
    const out = shapeSkin(
      {
        positions: position.array,
        skinIndex: base.source.getAttribute('skinIndex').array,
        skinWeight: base.source.getAttribute('skinWeight').array,
        bones: base.bones,
        proportional: Boolean(base.body.proportional),
      },
      recipe.shape,
    );
    // Face points (boards A35/A36) on a mesh body; our generated body has its own face shapes for the controls.
    const generated = Boolean(base.mesh.userData.humanMaterial);
    const fromControls = generated ? [] : featurePoints(recipe.shape.face);
    const own = recipe.shape.facePoints;
    // With the Points view open, the named points not moved yet are drawn too (they change nothing).
    const marks = faceMarks ? FACE_LANDMARK_NAMES.filter((id) => !own.some((point) => point.id === id)).map((id) => landmarkPoint(id)) : [];
    const points = [...fromControls, ...own, ...marks];
    face = null;
    if (base.hasModel && !generated) {
      const bones = base.bones.map((bone, i) => {
        const e = out.bind[i]!.elements;
        return { role: bone.role, ...(bone.name ? { name: bone.name } : {}), at: [e[12]!, e[13]!, e[14]!] as const };
      });
      const sculpted = sculptFace(
        { positions: out.positions, skinIndex: base.source.getAttribute('skinIndex').array, skinWeight: base.source.getAttribute('skinWeight').array, bones },
        points,
      );
      const headBone = base.bones.findIndex((bone) => bone.role === 'head' && bone.name !== undefined && /Head$/.test(bone.name));
      if (sculpted)
        face = {
          frame: sculpted.frame,
          anchors: sculpted.anchors.filter((anchor) => anchor.of >= fromControls.length),
          bone: Math.max(0, headBone >= 0 ? headBone : base.roles.indexOf('head')),
        };
    }
    shapedOut = out;
    measured = measureOut(out);
    const target = base.owned.getAttribute('position') as BufferAttribute;
    (target.array as Float32Array).set(out.positions);
    target.needsUpdate = true;
    base.owned.computeBoundingBox();
    base.owned.computeBoundingSphere();
    let top = -Infinity;
    for (let i = 1; i < out.positions.length; i += 3) top = Math.max(top, out.positions[i]!);
    height = Number.isFinite(top) ? top - out.minY.after : 0;
    skeleton.bones.forEach((bone, i) => {
      bone.position.copy(out.rest[i]!);
      skeleton.boneInverses[i]!.copy(out.bind[i]!).invert();
    });
    // Clips on the shaped body: the Hips drop of sitting follows the new size.
    const shaped = shapedBody(base.body, out.rest, recipe.shape);
    clips = CORE_ANIMATIONS.map((animation) => fixedClip(animation, shaped));
    restart(clipName, action?.time ?? 0);
    drawTapes();
  };

  /** Shapes the drawn body's source at a shape (nothing is drawn). */
  const shapeOf = (shape: CharacterShape): ShapeOutput | null =>
    base
      ? shapeSkin(
          {
            positions: base.source.getAttribute('position').array,
            skinIndex: base.source.getAttribute('skinIndex').array,
            skinWeight: base.source.getAttribute('skinWeight').array,
            bones: base.bones,
            proportional: Boolean(base.body.proportional),
          },
          shape,
        )
      : null;
  const measureOut = (out: ShapeOutput): BodyMeasurements | null =>
    base
      ? measureBody({
          positions: out.positions,
          skinIndex: base.source.getAttribute('skinIndex').array,
          skinWeight: base.source.getAttribute('skinWeight').array,
          index: base.source.index?.array ?? null,
          names: base.mesh.skeleton.bones.map((bone) => bone.name),
          joints: out.bind.map((matrix) => new Vector3().setFromMatrixPosition(matrix)),
        })
      : null;

  // Board A31 tapes: each tape hangs on its bone, so it follows the moves; the height ruler stands beside the body.
  let measured: BodyMeasurements | null = null;
  let tapesOn = false;
  let tapeFocus: BodySize | null = null;
  const tapeLines: Array<Line> = [];
  const tapeMaterial = new LineBasicMaterial({ color: 0x5eead4, transparent: true, opacity: 0.75, depthTest: false });
  const tapeFocusMaterial = new LineBasicMaterial({ color: 0xfbbf24, depthTest: false });
  const clearTapes = () => {
    for (const line of tapeLines.splice(0)) {
      line.removeFromParent();
      line.geometry.dispose();
    }
  };
  const drawTapes = () => {
    clearTapes();
    if (!tapesOn || !base || !measured) return;
    const skeleton = base.mesh.skeleton;
    const bindMatrix = base.mesh.bindMatrix;
    const local = new Vector3();
    for (const [size, tape] of Object.entries(measured.tapes) as Array<[BodySize, NonNullable<BodyMeasurements['tapes'][BodySize]>]>) {
      const bone = skeleton.bones[tape.bone];
      if (!bone) continue;
      const toBone = skeleton.boneInverses[tape.bone]!.clone().multiply(bindMatrix);
      const points: number[] = [];
      for (let i = 0; i < tape.points.length; i += 3) {
        local.set(tape.points[i]!, tape.points[i + 1]!, tape.points[i + 2]!).applyMatrix4(toBone);
        points.push(local.x, local.y, local.z);
      }
      // WebGPU has no loop lines: a closed tape ends where it started.
      if (tape.closed && points.length >= 6) points.push(points[0]!, points[1]!, points[2]!);
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new BufferAttribute(new Float32Array(points), 3));
      const line = new Line(geometry, size === tapeFocus ? tapeFocusMaterial : tapeMaterial);
      line.renderOrder = size === tapeFocus ? 13 : 12;
      line.frustumCulled = false;
      bone.add(line);
      tapeLines.push(line);
    }
    // Height ruler: a line from the floor to the top of the head, a tick every 10 cm (longer every 50 cm).
    const box = base.owned.boundingBox;
    const x = (box ? box.min.x : -0.4) - 0.12;
    const ruler: number[] = [x, 0, 0, x, height, 0];
    for (let cm = 0; cm <= height * 100 + 0.01; cm += 10) {
      const tick = cm % 50 === 0 ? 0.06 : 0.03;
      ruler.push(x, cm / 100, 0, x + tick, cm / 100, 0);
    }
    ruler.push(x - 0.04, height, 0, x + 0.12, height, 0);
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(ruler), 3));
    const line = new LineSegments(geometry, tapeFocus === 'height' ? tapeFocusMaterial : tapeMaterial);
    line.renderOrder = 12;
    line.frustumCulled = false;
    scene.add(line);
    tapeLines.push(line);
  };

  let motionRequest = 0;
  let playSpeed = 1, playReverse = false;
  const restart = (name: string, time = 0) => {
    motionRequest++;
    const clip = clips.find((entry) => entry.name === name) ?? clips.find((entry) => entry.name === 'Idle');
    mixer.stopAllAction();
    mixer.uncacheRoot(avatar.root);
    action = null;
    if (!clip) return;
    clipName = clip.name;
    // Swims are shown lying in the water, as in play.
    avatar.pose.rotation.x = clipTilt(clip.name);
    action = mixer.clipAction(clip);
    action.setLoop(LoopRepeat, Infinity);
    action.timeScale = playSpeed * (playReverse ? -1 : 1);
    action.play();
    action.time = time % Math.max(clip.duration, 1e-3);
    startCompanion();
  };

  /** Puts the right geometry and material on the mesh for the view mode and shading. */
  const applyView = () => {
    if (!base) return;
    const setup = viewModeSetup(mode);
    const mesh = base.mesh;
    // The inspection stage keeps ground shadows without self-shadow acne on a deforming face.
    mesh.receiveShadow = false;
    mesh.geometry =
      setup.body === 'arms'
        ? base.arms
        : (setup.body === 'wire' || setup.body === 'muscles' || setup.body === 'fat') && base.quadWire
          ? base.quadWire
          : base.owned;
    mesh.visible = setup.body !== 'none';
    // The anime outline draws the same shaped body (it kept the unshaped one: a grey ghost around a taller
    // character).
    const shapedOutline = mesh.userData.outline as SkinnedMesh | undefined;
    if (shapedOutline) shapedOutline.geometry = base.owned;
    const material =
      setup.body === 'clay'
        ? clay
        : setup.body === 'ghost'
          ? ghost
          : setup.body === 'wire'
            ? wire
            : setup.body === 'muscles' || setup.body === 'fat'
              ? base.quadWire
                ? setup.body === 'muscles'
                  ? muscleView
                  : fatView
                : wire
            : setup.body === 'normals'
              ? normals
              : base.material;
    for (const one of [clay, ghost, normals, ...(Array.isArray(base.material) ? base.material : [base.material])]) {
      const shaded = one as Material & { flatShading?: boolean };
      if (shaded.flatShading !== (shading === 'flat') && one !== base.material && !(Array.isArray(base.material) && base.material.includes(one))) {
        shaded.flatShading = shading === 'flat';
        one.needsUpdate = true;
      }
    }
    if (mesh.material !== material) mesh.material = material;
    // The anime outline belongs to the body's own look only (not clay, wireframe, normals or first person).
    const outline = mesh.userData.outline as { visible: boolean } | undefined;
    if (outline) outline.visible = setup.body === 'own';
    // Mesh bodies take the recipe's tint (block bodies paint their colour areas).
    for (const material of Array.isArray(base.material) ? base.material : [base.material]) {
      const own = material as Material & { color?: Color };
      if (base.hasModel && own.color) {
        if (!sourceColors.has(material)) sourceColors.set(material, own.color.clone());
        own.color.copy(sourceColors.get(material)!).multiply(new Color(recipe.colors.tint));
      }
    }
    // Face details hung on bones (the block mouth) belong to the textured look only.
    for (const bone of mesh.skeleton.bones)
      for (const child of bone.children) if (!(child as Bone).isBone) child.visible = setup.body === 'own';
    boneLines.visible = setup.bones;
    if (jointDots) jointDots.visible = setup.bones;
    controls.enabled = setup.camera === 'orbit';
    camera.fov = setup.camera === 'eye' ? 70 : 32;
    camera.near = setup.camera === 'eye' ? 0.02 : 0.01;
    camera.updateProjectionMatrix();
    floor.visible = setup.camera === 'orbit';
  };

  // CHARACTER-CONTRACT: checked once per body (the skeleton and face shapes change only with the body).
  let contractFor = '', contract: CharacterContractSummary | null = null;
  const contractOf = (): CharacterContractSummary => {
    const key = `${avatar.body}:${avatar.skeleton.bones.length}:${Math.round(height * 100)}`;
    if (contract && key === contractFor) return contract;
    const joints = avatar.skeleton.bones.map((bone) => ({ name: bone.name, parent: (bone.parent as Bone | null)?.isBone ? bone.parent!.name : null }));
    const faceShapes = new Set<string>();
    let maxInfluencesPerVertex = 0;
    avatar.root.traverse((object) => {
      const mesh = object as SkinnedMesh;
      for (const name of Object.keys(mesh.morphTargetDictionary ?? {})) faceShapes.add(name);
      const weights = mesh.isSkinnedMesh ? mesh.geometry.getAttribute('skinWeight') : undefined;
      if (weights) for (let i = 0; i < weights.count; i++) { let used = 0; for (let k = 0; k < weights.itemSize; k++) if (weights.getComponent(i, k) > 0) used++; maxInfluencesPerVertex = Math.max(maxInfluencesPerVertex, used); }
    });
    contractFor = key;
    contract = summarizeCharacterContract(checkCharacterContract({ joints, faceShapes: [...faceShapes], maxInfluencesPerVertex, heightMetres: height }));
    return contract;
  };

  const info = (): CharacterStageInfo => {
    const geometry = base?.owned;
    const position = geometry?.getAttribute('position');
    return {
      body: recipe.body,
      ready: avatar.body === recipe.body,
      faces: geometry ? Math.round((geometry.index?.count ?? position?.count ?? 0) / 3) : 0,
      quads: (base?.source.userData.quads as number | undefined) ?? 0,
      vertices: position?.count ?? 0,
      bones: avatar.skeleton.bones.length,
      height: Math.round(height * 100) / 100,
      clip: clipName,
      expression: currentExpression,
      expressionSupported: avatar.expressionSupported,
      mouth: avatar.mouth,
      contract: contractOf(),
      backend,
      sizes: measured?.sizes ?? {},
    };
  };
  const emit = () => {
    const now = info();
    for (const listener of listeners) listener(now);
  };

  // Skin, eyes and makeup on a mesh body's own texture (board A21): made on first use, per drawn mesh.
  let painter: SkinPainter | null = null, painterFor: SkinnedMesh | null = null, painterTried = false, paintedAs = '';
  const paintSkin = () => {
    if (!base || !base.hasModel || base.mesh.userData.humanMaterial) return;
    const want: SkinPaint = { skin: recipe.colors.retoneSkin ? recipe.colors.skin : null, eyes: recipe.colors.eyes || null, makeup: recipe.makeup };
    if (painterFor !== base.mesh) {
      painter?.dispose();
      painter = null;
      painterFor = base.mesh;
      painterTried = false;
      paintedAs = '';
    }
    const key = JSON.stringify(want);
    if (key === paintedAs) return;
    if (!painter) {
      if (paintIsPlain(want) || painterTried) return;
      painterTried = true;
      const source = base.source;
      const position = source.getAttribute('position'), uv = source.getAttribute('uv');
      if (!uv) return;
      const index = source.index ? source.index.array : Uint32Array.from({ length: position.count }, (_, i) => i);
      const triangles = index.length / 3;
      const material = new Uint16Array(triangles);
      for (const group of source.groups)
        for (let t = Math.floor(group.start / 3), end = Math.min(triangles, Math.floor((group.start + group.count) / 3)); t < end; t++)
          material[t] = group.materialIndex ?? 0;
      painter = skinPainter(
        base.mesh,
        {
          positions: Float32Array.from(position.array as ArrayLike<number>),
          uv: uv.array as ArrayLike<number>,
          index,
          skinIndex: source.getAttribute('skinIndex').array,
          skinWeight: source.getAttribute('skinWeight').array,
          bones: base.bones.map((bone) => {
            const e = bone.bind.elements;
            return { role: bone.role, ...(bone.name ? { name: bone.name } : {}), at: [e[12]!, e[13]!, e[14]!] as const };
          }),
        },
        (t) => material[t]!,
      );
      if (!painter) return;
    }
    painter.apply(want);
    paintedAs = key;
  };

  /**
   * Hair, brows and beard cards (board A22) on a mesh body with a head: grown on the shaped head, skinned to the
   * head bone. The body's own hair (its materials named hair) is hidden while a card style is worn.
   */
  let shapedOut: ShapeOutput | null = null;
  let ownHairOf: { mesh: SkinnedMesh; has: boolean } | null = null;
  let hair: { group: ReturnType<typeof hairObject> | null; mesh: SkinnedMesh; key: string; ownHidden: Material[]; found: boolean; fromOwn?: boolean } | null = null;
  const growHair = () => {
    if (!base) return;
    if (hair && hair.mesh !== base.mesh) {
      if (hair.group) disposeHair(hair.group);
      for (const material of hair.ownHidden) material.visible = true;
      hair = null;
    }
    const generated = Boolean(base.mesh.userData.humanMaterial);
    const want = recipe.hairdo;
    const hat = recipe.outfit.hat && !recipe.outfit.hat.hidden ? { style: recipe.outfit.hat.style, length: recipe.outfit.hat.length } : null;
    const plain = want.style === 'own' && want.brows === 'own' && want.beard === 'own' && !hat;
    if (!base.hasModel || generated || !shapedOut || (plain && !hair)) return;
    const key = JSON.stringify([want, recipe.colors.hair, recipe.shape, hat]);
    if (hair?.key === key) return;
    if (hair?.group) disposeHair(hair.group);
    for (const material of hair?.ownHidden ?? []) material.visible = true;
    const materials = Array.isArray(base.mesh.material) ? base.mesh.material : [base.mesh.material];
    const source = base.source;
    const out = shapedOut;
    const bones = base.bones.map((bone, i) => {
      const e = out.bind[i]!.elements;
      return { role: bone.role, ...(bone.name ? { name: bone.name } : {}), at: [e[12]!, e[13]!, e[14]!] as const };
    });
    const normal = source.getAttribute('normal');
    const input = {
      positions: out.positions,
      skinIndex: source.getAttribute('skinIndex').array,
      skinWeight: source.getAttribute('skinWeight').array,
      bones,
      normals: normal ? (normal.array as ArrayLike<number>) : undefined,
    };
    const ownHair = ownHairMaterials(input, source.groups, source.index ? source.index.array : null, materials.map((m) => m.name));
    ownHairOf = { mesh: base.mesh, has: ownHair.size > 0 };
    let ownHidden = want.style === 'own' && !hat ? [] : materials.filter((_, i) => ownHair.has(i));
    for (const material of ownHidden) material.visible = false;
    let group: ReturnType<typeof hairObject> | null = null;
    let found = true;
    let fromOwn: boolean | undefined;
    if (!plain) {
      const count = source.getAttribute('position').count;
      const skip = new Uint8Array(count);
      if (ownHair.size) {
        const index = source.index ? source.index.array : null;
        for (const g of source.groups)
          if (ownHair.has(g.materialIndex ?? 0))
            for (let k = g.start; k < g.start + g.count; k++) skip[index ? index[k]! : k] = 1;
      }
      const cards = hairCards({ ...input, skip }, want, recipe.colors.hair, hat);
      found = Boolean(cards);
      fromOwn = cards?.fromOwn;
      // No own hair could be read: its own hair stays as it was (board A52, "Nothing found").
      if (fromOwn === false && !hat) {
        for (const material of ownHidden) material.visible = true;
        ownHidden = [];
      }
      const headBone = base.bones.findIndex((bone) => bone.role === 'head' && bone.name !== undefined && /Head$/.test(bone.name));
      if (cards) {
        group = hairObject(cards, base.mesh.skeleton, base.mesh.bindMatrix, Math.max(0, headBone >= 0 ? headBone : base.roles.indexOf('head')));
        base.mesh.add(group);
      }
    }
    hair = { group, mesh: base.mesh, key, ownHidden, found, ...(fromOwn !== undefined ? { fromOwn } : {}) };
  };

  /**
   * Clothes (board A23) on a mesh body: garments made from the shaped body, skinned like it; the skin under them is
   * left out of the drawn body (its triangles), and put back when the garment comes off.
   */
  let dressed: {
    mesh: SkinnedMesh;
    key: string;
    group: Group | null;
    index: BufferAttribute | null;
    groups: Array<{ start: number; count: number; materialIndex?: number | undefined }>;
    missing: Array<{ slot: OutfitSlot; reason: string }>;
    tubes: ClothTube[];
  } | null = null;
  const undress = () => {
    if (!dressed) return;
    if (dressed.group) disposeClothes(dressed.group);
    if (base && dressed.mesh === base.mesh) {
      base.owned.setIndex(dressed.index);
      base.owned.clearGroups();
      for (const g of dressed.groups) base.owned.addGroup(g.start, g.count, g.materialIndex);
    }
    dressed = null;
  };
  const dress = () => {
    if (!base) return;
    if (dressed && dressed.mesh !== base.mesh) dressed = null;
    const generated = Boolean(base.mesh.userData.humanMaterial);
    const worn = wornGarments(recipe.outfit);
    if (!base.hasModel || generated || !shapedOut || (!worn.length && !dressed)) return;
    const key = JSON.stringify([recipe.outfit, recipe.shape]);
    if (dressed?.key === key) return;
    const keep = dressed ? { index: dressed.index, groups: dressed.groups } : { index: base.owned.index, groups: base.owned.groups.map((g) => ({ ...g })) };
    undress();
    if (!worn.length) return;
    const source = base.source;
    const out = shapedOut;
    const bones = base.bones.map((bone, i) => {
      const e = out.bind[i]!.elements;
      return { role: bone.role, ...(bone.name ? { name: bone.name } : {}), at: [e[12]!, e[13]!, e[14]!] as const };
    });
    const index = keep.index ? keep.index.array : null;
    const input = {
      positions: out.positions,
      skinIndex: source.getAttribute('skinIndex').array,
      skinWeight: source.getAttribute('skinWeight').array,
      bones,
      index,
    };
    // The body's own hair and eyes are never clothed.
    const materials = Array.isArray(base.mesh.material) ? base.mesh.material : [base.mesh.material];
    const own = ownHairMaterials(input, source.groups, index, materials.map((m) => m.name));
    const skip = new Uint8Array(source.getAttribute('position').count);
    for (const g of keep.groups) if (own.has(g.materialIndex ?? 0)) for (let k = g.start; k < g.start + g.count; k++) skip[index ? index[k]! : k] = 1;
    const made = makeClothes({ ...input, skip }, recipe.outfit);
    const group = made.garments.length ? clothesObject(made.garments, base.mesh.skeleton, base.mesh.bindMatrix) : null;
    if (group) base.mesh.add(group);
    // The drawn body without the covered triangles, group by group.
    const kept: number[] = [];
    const groups: Array<{ start: number; count: number; materialIndex?: number }> = [];
    const triangles = (index ? index.length : source.getAttribute('position').count) / 3;
    const ofGroup = keep.groups.length ? keep.groups : [{ start: 0, count: triangles * 3, materialIndex: 0 }];
    for (const g of ofGroup) {
      const start = kept.length;
      for (let t = Math.floor(g.start / 3); t < Math.min(triangles, Math.floor((g.start + g.count) / 3)); t++) {
        if (made.hidden[t]) continue;
        for (let k = 0; k < 3; k++) kept.push(index ? index[t * 3 + k]! : t * 3 + k);
      }
      groups.push({ start, count: kept.length - start, ...(g.materialIndex !== undefined ? { materialIndex: g.materialIndex } : {}) });
    }
    base.owned.setIndex(kept);
    base.owned.clearGroups();
    for (const g of groups) base.owned.addGroup(g.start, g.count, g.materialIndex);
    dressed = { mesh: base.mesh, key, group, index: keep.index, groups: keep.groups, missing: made.missing, tubes: made.tubes };
  };

  /** After any change of the avatar: capture a new mesh or geometry, reshape, restyle, and tell the page. */
  const refresh = () => {
    if (
      !base ||
      base.mesh !== avatar.mesh ||
      (avatar.mesh.geometry !== base.owned &&
        avatar.mesh.geometry !== base.arms &&
        avatar.mesh.geometry !== base.quadWire)
    )
      capture();
    reshape();
    applyView();
    paintSkin();
    growHair();
    dress();
    emit();
  };

  const resetView = () => {
    const middle = Math.max(0.4, height * 0.55);
    const distance = Math.max(2.2, height * 2.6);
    controls.target.set(0, middle, 0);
    camera.position.set(
      Math.sin(Math.PI / 7) * distance,
      middle + height * 0.12,
      Math.cos(Math.PI / 7) * distance,
    );
    controls.update();
  };
  const frameAvatar = (framing: 'full' | 'bust' | 'face', horizontalAnchor = .5) => {
    portraitAnchor=Math.max(.2,Math.min(.8,horizontalAnchor));
    portrait = framing;
    const fraction = framing === 'full' ? 1.12 : framing === 'bust' ? .60 : .27;
    const center = height * (framing === 'full' ? .52 : framing === 'bust' ? .74 : .91);
    const half = height * fraction / 2;
    const tangent = Math.tan(camera.fov * Math.PI / 360);
    const distance = Math.max(half / tangent, height * .30 / (tangent * Math.max(.15, camera.aspect)));
    const w=Math.max(1,portraitSize?.width??container.clientWidth),h=Math.max(1,portraitSize?.height??container.clientHeight);
    camera.clearViewOffset();
    if(portraitAnchor!==.5)camera.setViewOffset(w,h,(.5-portraitAnchor)*w,0,w,h);
    controls.target.set(0, center, 0);
    camera.position.set(0, center, distance);
    controls.update();
  };
  const focusFace = () => {
    // The eyes sit about 8 % of the height below the top of the head.
    const eyes = height * 0.92;
    controls.target.set(0, eyes, 0.05);
    camera.position.set(0, eyes + 0.02, 0.62);
    controls.update();
  };
  const lookFrom = (face: ViewFace) => {
    const [x, y, z] = FACE_DIRECTIONS[face];
    const distance = camera.position.distanceTo(controls.target);
    const direction = new Vector3(x, y, z + (y !== 0 ? 0.001 : 0)).normalize();
    camera.position.copy(controls.target).addScaledVector(direction, distance);
    controls.update();
  };
  const viewCube = showCube ? new ViewCube(container, lookFrom, { corner: 'top-right', size: 52 }) : null;

  refresh();
  resetView();

  // First person: the upper arms turn forward after the clip (and back before the next one).
  const upperArms = () =>
    base
      ? base.mesh.skeleton.bones.filter((bone, i) => {
          const parent = base!.bones[i]?.parent ?? -1;
          return base!.roles[i] === 'arm' && (parent < 0 || base!.roles[parent] !== 'arm');
        })
      : [];
  const saved = new Map<Bone, Quaternion>();
  const forward = (side: number) => new Quaternion().setFromEuler(new Euler(-0.95, -0.28 * side, 0, 'YXZ'));
  const eye = new Vector3();
  const look = new Vector3();
  const matrix = new Matrix4();
  const point = new Vector3();
  const clock = new Timer();

  const drawBones = () => {
    if (!base || !boneLines.visible) return;
    const bones = base.mesh.skeleton.bones;
    const lines = boneLines.geometry.getAttribute('position') as BufferAttribute;
    let n = 0;
    const scale = Math.max(0.5, height / 1.8);
    bones.forEach((bone, i) => {
      bone.getWorldPosition(point);
      jointDots?.setMatrixAt(i, matrix.makeScale(scale, scale, scale).setPosition(point));
      const parent = bone.parent as Bone | null;
      if (!parent?.isBone) return;
      lines.setXYZ(n++, point.x, point.y, point.z);
      parent.getWorldPosition(point);
      lines.setXYZ(n++, point.x, point.y, point.z);
    });
    lines.needsUpdate = true;
    if (jointDots) jointDots.instanceMatrix.needsUpdate = true;
  };

  // The motion lab's held pose (board M11): set after the mixer each frame; the bones it moved go back when it ends.
  let held: { bones: Readonly<Record<string, readonly number[]>>; root: readonly number[] } | null = null;
  const touched = new Map<Bone, { q: Quaternion; p: Vector3 }>();
  const heldQ = new Quaternion(), heldPart = new Quaternion(), heldE = new Euler();
  const jointBones = () => {
    const prefix = base?.body.bonePrefix ?? '';
    return new Map(avatar.skeleton.bones.map((bone) => [prefix && bone.name.startsWith(prefix) ? bone.name.slice(prefix.length) : bone.name, bone]));
  };
  const applyHeld = () => {
    if (!held || !base) return;
    const body = base.body, bones = jointBones();
    const remember = (bone: Bone) => { if (!touched.has(bone)) touched.set(bone, { q: bone.quaternion.clone(), p: bone.position.clone() }); };
    const turn = (v: readonly number[] | undefined) => heldPart.setFromEuler(heldE.set(((v?.[0] ?? 0) * Math.PI) / 180, ((v?.[1] ?? 0) * Math.PI) / 180, ((v?.[2] ?? 0) * Math.PI) / 180, 'XYZ'));
    for (const [joint, sources] of Object.entries(body.animation)) {
      const bone = bones.get(joint);
      if (!bone) continue;
      remember(bone);
      heldQ.identity();
      for (const source of sources) heldQ.multiply(turn(held.bones[source]));
      bone.quaternion.copy(heldQ);
    }
    for (const joint of body.joints) {
      const bone = bones.get(joint.name);
      if (!bone || !FINGER_JOINT.test(joint.name) || !held.bones[joint.name]) continue;
      remember(bone);
      bone.quaternion.copy(turn(held.bones[joint.name]));
    }
    const root = body.joints[0], rootBone = root ? bones.get(root.name) : undefined;
    if (root && rootBone) { remember(rootBone); rootBone.position.set(root.at[0] + (held.root[0] ?? 0), root.at[1] + (held.root[1] ?? 0), root.at[2] + (held.root[2] ?? 0)); }
  };
  const tmp = new Vector3();

  // Board A24: a kept frame held on the body (after the mixer each frame, like the held pose).
  let kept: { bones: Readonly<Record<string, readonly number[]>>; root: readonly number[] } | null = null;
  const applyKept = () => {
    if (!kept || !base) return;
    const bones = jointBones();
    for (const [name, q] of Object.entries(kept.bones)) {
      const bone = bones.get(name);
      if (!bone || q.length !== 4) continue;
      if (!touched.has(bone)) touched.set(bone, { q: bone.quaternion.clone(), p: bone.position.clone() });
      bone.quaternion.set(q[0]!, q[1]!, q[2]!, q[3]!).normalize();
    }
    const root = base.body.joints[0], rootBone = root ? bones.get(root.name) : undefined;
    if (rootBone && kept.root.length === 3) {
      if (!touched.has(rootBone)) touched.set(rootBone, { q: rootBone.quaternion.clone(), p: rootBone.position.clone() });
      rootBone.position.set(kept.root[0]!, kept.root[1]!, kept.root[2]!);
    }
  };
  const letGo = () => {
    const live = new Set(avatar.skeleton.bones);
    for (const [bone, rest] of touched) if (live.has(bone)) { bone.quaternion.copy(rest.q); bone.position.copy(rest.p); }
    touched.clear();
    mixer.update(0);
  };
  // Board A24 face track: the face follows the playing move's track in the recipe.
  let trackFace: AvatarExpression | null = null;
  const followFaceTrack = () => {
    if (held || kept || !action) return;
    const track = recipe.faceTracks?.[clipName];
    if (!track?.length) {
      if (trackFace !== null) { trackFace = null; currentExpression = 'neutral'; avatar.setExpression('neutral'); }
      return;
    }
    const duration = action.getClip().duration || 1;
    const t = (((action.time % duration) + duration) % duration) / duration;
    const face = faceAt(track, t) as AvatarExpression;
    if (face !== trackFace && (face === 'neutral' || avatar.expressionSupported)) {
      trackFace = face;
      currentExpression = face;
      avatar.setExpression(face);
    }
  };

  /** Face-shape weights of the editor's tries on every mesh of the body that has them; shapes it set before go back to 0. */
  const applyFaceShapes = () => {
    const weights = faceShapes ?? {};
    avatar.root.traverse((object) => {
      const mesh = object as SkinnedMesh;
      const names = mesh.morphTargetDictionary, influences = mesh.morphTargetInfluences;
      if (!names || !influences) return;
      for (const key of faceShapeKeys) { const i = names[key]; if (i !== undefined && !(key in weights)) influences[i] = 0; }
      for (const [key, value] of Object.entries(weights)) { const i = names[key]; if (i !== undefined) influences[i] = Math.max(0, Math.min(1, value)); }
    });
    faceShapeKeys.clear();
    for (const key of Object.keys(weights)) faceShapeKeys.add(key);
  };
  /** Bind space to world for the head (the same chain the skinning uses). */
  const headToWorld = () => {
    if (!base || !face) return null;
    const bone = base.mesh.skeleton.bones[face.bone];
    if (!bone) return null;
    return bone.matrixWorld.clone().multiply(base.mesh.skeleton.boneInverses[face.bone]!).multiply(base.mesh.bindMatrix);
  };
  /** A screen point (pixels) on the plane through `through` that faces the camera. */
  const screenToWorld = (x: number, y: number, through: readonly number[]): [number, number, number] => {
    const width = Math.max(1, container.clientWidth), heightPx = Math.max(1, container.clientHeight);
    const dir = new Vector3((x / width) * 2 - 1, -(y / heightPx) * 2 + 1, 0.5).unproject(camera).sub(camera.position).normalize();
    const normal = camera.getWorldDirection(new Vector3());
    const point = new Vector3(through[0] ?? 0, through[1] ?? 0, through[2] ?? 0);
    const t = point.sub(camera.position).dot(normal) / (dir.dot(normal) || 1e-6);
    const hit = camera.position.clone().addScaledVector(dir, t);
    return [hit.x, hit.y, hit.z];
  };
  let painting: MusclePaintMode | null = null;
  renderer.setAnimationLoop(() => {
    clock.update();
    const delta = Math.min(clock.getDelta(), 0.1);
    const firstPerson = mode === 'first-person';
    for (const [bone, q] of saved) bone.quaternion.copy(q);
    saved.clear();
    if (!paused && !held && !kept) { mixer.update(delta); companion?.mixer.update(delta); }
    // A body may swap its meshes or materials after it loads: keep the companion see-through.
    companion?.seeThrough();
    applyHeld();
    applyKept();
    followFaceTrack();
    avatar.root.updateMatrixWorld(true);
    if (firstPerson && handsUp)
      for (const bone of upperArms()) {
        saved.set(bone, bone.quaternion.clone());
        const side = Math.sign(base!.bones[base!.mesh.skeleton.bones.indexOf(bone)]!.rest.x) || 1;
        bone.quaternion.premultiply(forward(side));
      }
    // Screen eyes look at whoever watches the stage.
    if (!paused) { avatar.updateSprings(delta); avatar.setGazeTarget(camera.position); }
    // The face keeps following its expression while a move is paused (a kept or scrubbed frame shows its face).
    avatar.updateExpression(delta);
    if (faceShapes || faceShapeKeys.size) applyFaceShapes();
    const material = base?.material;
    const face = (Array.isArray(material) ? material[0] : material)?.userData.face as FaceUniforms | undefined;
    if (face) face.eyeClosure.value = eyeClosure;
    avatar.root.updateMatrixWorld(true);
    if (firstPerson && base) {
      const head = base.mesh.skeleton.bones[base.roles.indexOf('head')];
      if (head) head.getWorldPosition(eye);
      else eye.set(0, height * 0.92, 0);
      const s = Math.max(0.4, height / 1.8);
      eye.add(look.set(0, 0.11 * s, 0.06 * s));
      camera.position.copy(eye);
      camera.lookAt(look.copy(eye).add(new Vector3(0, -0.5, 1)));
    } else controls.update();
    drawBones();
    viewCube?.update(camera);
    renderer.render(scene, camera);
  });
  const resize = new ResizeObserver(() => {
    const width = container.clientWidth;
    const heightPx = Math.max(1, container.clientHeight);
    camera.aspect = width / heightPx;
    camera.updateProjectionMatrix();
    renderer.setSize(width, heightPx);
    if (portrait) frameAvatar(portrait,portraitAnchor);
  });
  resize.observe(container);

  const presentAnimation = (id: string): boolean => {
      const name = id === 'idle' ? 'Idle' : CORE_ANIMATIONS.find(row => row.manifest.id === id)?.clip ?? id;
      if (avatarMotionEntry(name)) {
        const request = ++motionRequest, geometry = avatar.mesh.geometry;
        void resolveAvatarLibraryMotion(avatar.root, name).then(result => {
          if (!result || request !== motionRequest || avatar.mesh.geometry !== geometry) return;
          clips = [...clips.filter(clip => clip.name !== name), result.clip];
          restart(name); emit();
        });
        return true;
      }
      if (!clips.some(clip => clip.name === name)) return false; restart(name); emit(); return true;
  };

  return {
    get info() {
      return info();
    },
    get clips() {
      return clips.map((clip) => clip.name);
    },
    measureShape(shape) {
      const out = shapeOf(shape);
      return (out && measureOut(out)?.sizes) ?? {};
    },
    facePoints() {
      const toWorld = headToWorld();
      if (!face || !toWorld) return null;
      const v = new Vector3();
      return {
        frame: face.frame,
        points: face.anchors.map(({ id, side, pinned, at }) => {
          v.set(at[0], at[1], at[2]).applyMatrix4(toWorld);
          return { id, side, pinned, world: [v.x, v.y, v.z] as [number, number, number] };
        }),
      };
    },
    faceDrag(world, from, to, depth) {
      const toWorld = headToWorld();
      if (!face || !toWorld) return [0, 0, 0];
      const a = new Vector3(...screenToWorld(from[0], from[1], world));
      const b = new Vector3(...screenToWorld(to[0], to[1], world));
      const delta = b.sub(a);
      const back = toWorld.clone().invert();
      // Directions only: the head's turn and scale, not its place.
      back.setPosition(0, 0, 0);
      const local = delta.applyMatrix4(back);
      if (depth) {
        // Up the screen brings the point out of the face; across does nothing.
        const out = local.y;
        local.set(0, 0, out);
      }
      const unit = face.frame.height || 1;
      return [local.x / unit, local.y / unit, local.z / unit];
    },
    setFaceMarks(on) {
      if (faceMarks === on) return;
      faceMarks = on;
      refresh();
    },
    checkFit() {
      const moves = ['Idle', 'Walk', 'Wave'];
      if (!base || !dressed || dressed.mesh !== base.mesh || !dressed.tubes.length || !dressed.group) return moves.map((move) => ({ move, fits: true, spots: [] }));
      const mesh = base.mesh;
      const keyOf = (i: number) => (base!.bones[i]!.name ?? '').replace(/^.*[:|]/, '').replace(/^[^A-Z]*/, '');
      const find = (key: string) => base!.bones.findIndex((_, i) => keyOf(i) === key);
      const limbs = [
        ['LeftLeg', 'left knee', 0.05], ['RightLeg', 'right knee', 0.05], ['LeftFoot', 'left ankle', 0.04], ['RightFoot', 'right ankle', 0.04],
        ['LeftHand', 'left hand', 0.035], ['RightHand', 'right hand', 0.035],
      ] as const;
      const scale = (height || 1.75) / 1.75;
      const savedClip = clipName, savedTime = action?.time ?? 0;
      const results: Array<{ move: string; fits: boolean; spots: string[] }> = [];
      const cloth = dressed.group.children as SkinnedMesh[];
      const v = new Vector3(), q = new Vector3(), inv = new Matrix4();
      for (const move of moves) {
        const clip = clips.find((entry) => entry.name === move);
        if (!clip) continue;
        mixer.stopAllAction();
        const play = mixer.clipAction(clip);
        play.play();
        const spots = new Map<string, number>();
        const note = (what: string, cm: number) => spots.set(what, Math.max(spots.get(what) ?? 0, cm));
        for (let step = 0; step < 16; step++) {
          play.time = (step / 16) * clip.duration;
          mixer.update(0);
          avatar.root.updateMatrixWorld(true);
          for (const tube of dressed.tubes) {
            const garment = cloth[tube.garment];
            if (!garment) continue;
            // The posed cloth, ring by ring: centre, height and each vertex.
            const rings: Array<{ c: Vector3; at: Vector3[] }> = [];
            for (let k = 0; k < tube.rings; k++) {
              const at: Vector3[] = [];
              const c = new Vector3();
              for (let a = 0; a < tube.seg; a++) {
                garment.getVertexPosition(tube.start + k * tube.seg + a, v);
                at.push(v.clone());
                c.add(v);
              }
              rings.push({ c: c.multiplyScalar(1 / tube.seg), at });
            }
            inv.copy(garment.matrixWorld).invert();
            for (const [key, label, limb] of limbs) {
              const b = find(key);
              if (b < 0) continue;
              q.setFromMatrixPosition(mesh.skeleton.bones[b]!.matrixWorld).applyMatrix4(inv);
              // Below the second-last ring a foot shows under the hem, as it should.
              if (q.y > rings[0]!.c.y || q.y < rings[rings.length - 2]!.c.y) continue;
              let ring = rings[0]!;
              for (const r of rings) if (Math.abs(r.c.y - q.y) < Math.abs(ring.c.y - q.y)) ring = r;
              const dx = q.x - ring.c.x, dz = q.z - ring.c.z;
              const d = Math.hypot(dx, dz);
              let best = -2, reach = 0;
              for (const p of ring.at) {
                const px = p.x - ring.c.x, pz = p.z - ring.c.z, pr = Math.hypot(px, pz) || 1;
                const dot = d > 1e-6 ? (px * dx + pz * dz) / (pr * d) : 1;
                if (dot > best) {
                  best = dot;
                  reach = pr;
                }
              }
              const gap = d + limb * scale - reach;
              const what = tube.slot === 'bottom' ? 'skirt' : 'cloth';
              const hand = key.endsWith('Hand');
              // Legs must stay inside the cloth; hands must stay outside it.
              if (!hand && gap > 0.015 * scale) note(`${label} through the ${what}`, gap * 100);
              if (hand && gap < -limb * scale) note(`${label} inside the ${what}`, -gap * 100);
            }
          }
        }
        results.push({ move, fits: spots.size === 0, spots: [...spots].map(([what, cm]) => `${what} (${Math.max(1, Math.round(cm))} cm)`) });
      }
      restart(savedClip, savedTime);
      return results;
    },
    clothesKind() {
      if (!base) return { kind: 'none', missing: [] };
      if (base.mesh.userData.humanMaterial) return { kind: 'generated', missing: [] };
      if (!base.hasModel) return { kind: 'colours', missing: [] };
      return { kind: 'made', missing: dressed?.mesh === base.mesh ? dressed.missing : [] };
    },
    hairKind() {
      if (!base) return { kind: 'none', grown: null, ownHair: false };
      if (base.mesh.userData.humanMaterial) return { kind: 'generated', grown: null, ownHair: false };
      if (!base.hasModel) return { kind: 'colour', grown: null, ownHair: false };
      return { kind: 'cards', grown: hair && hair.group !== null ? true : hair && !hair.found ? false : null, ownHair: ownHairOf?.mesh === base.mesh ? ownHairOf.has : true, ...(hair?.fromOwn !== undefined && recipe.hairdo.style === 'from_own' ? { fromOwn: hair.fromOwn } : {}) };
    },
    skinPaint() {
      if (!base) return { kind: 'none', painted: null };
      if (base.mesh.userData.humanMaterial) return { kind: 'generated', painted: null };
      if (!base.hasModel) return { kind: 'blocks', painted: null };
      return { kind: 'texture', painted: painter ? true : painterTried ? false : null };
    },
    faceSpot(x, y) {
      const toWorld = headToWorld();
      if (!face || !toWorld) return null;
      const { frame } = face;
      const front = new Vector3(frame.centre, frame.eyeY, frame.front).applyMatrix4(toWorld);
      const hit = new Vector3(...screenToWorld(x, y, [front.x, front.y, front.z])).applyMatrix4(toWorld.clone().invert());
      const u = (hit.x - frame.centre) / frame.half, v = (hit.y - frame.eyeY) / frame.height;
      return Math.abs(u) <= 2.5 && Math.abs(v) <= 1 ? { u, v } : null;
    },
    setFaceShapes(weights) {
      faceShapes = weights && Object.keys(weights).length ? { ...weights } : null;
    },
    setTapes(on, focus = null) {
      if (on === tapesOn && focus === tapeFocus) return;
      tapesOn = on;
      tapeFocus = focus;
      drawTapes();
    },
    setRecipe(next) {
      const bodyChanged = next.body !== recipe.body;
      recipe = next;
      // The avatar replaces or disposes what its mesh draws: give it back its own material and the full geometry.
      if (base) {
        base.mesh.material = base.material;
        base.mesh.geometry = base.owned;
      }
      avatar.setLook({ ...lookOf(next), scale: { height: 1, width: 1, head: 1 } });
      refresh();
      if (companion) makeCompanion(companion.clip, companion.place);
      if (bodyChanged) resetView();
    },
    setAnatomyFocus(muscle, fat) {
      muscleFocus.value = muscle;
      fatFocus.value = fat;
    },
    setViewMode(next) {
      const wasEye = mode === 'first-person';
      mode = next;
      applyView();
      if (wasEye && next !== 'first-person') resetView();
    },
    setShading(next) {
      shading = next;
      applyView();
    },
    setGrid(on) {
      grid.visible = on;
    },
    setHandsUp(on) {
      handsUp = on;
    },
    setColors(colors) {
      const visible = grid.visible;
      scene.remove(grid);
      grid.geometry.dispose();
      (grid.material as Material).dispose();
      grid = new GridHelper(6, 24, colors.grid, colors.grid);
      (grid.material as Material).transparent = true;
      (grid.material as Material).opacity = 0.35;
      grid.visible = visible;
      scene.add(grid);
      (boneLines.material as LineBasicMaterial).color.set(colors.line);
      dotMaterial.color.set(colors.line);
      wire.color.set(colors.line);
      anatomyLine.value.set(colors.line);
    },
    presentAnimation,
    setMouth(shape) { avatar.setMouth(shape); },
    presentExpression(expression) { if (expression !== 'neutral' && !avatar.expressionSupported) return false; currentExpression = expression; avatar.setExpression(expression); emit(); return true; },
    async loadLibraryMotion(id, as) {
      const result = await resolveAvatarLibraryMotion(avatar.root, id);
      if (!result) return false;
      result.clip.name = as; clips = [...clips.filter(row => row.name !== as), result.clip]; emit(); return true;
    },
    async importAvatarMotion(id, data) {
      const clip = await retargetAvatarMotion(data, avatar, id); clips = [...clips.filter(row => row.name !== id), clip]; emit(); return true;
    },
    play(name) {
      if (avatarMotionEntry(name)) { presentAnimation(name); return; }
      restart(name);
      emit();
    },
    setEyeClosure(amount) {
      eyeClosure = amount === null || !Number.isFinite(amount) ? -1 : Math.max(0, Math.min(1, amount));
    },
    setPaused(next) {
      paused = next;
    },
    setHeldPose(pose) {
      held = pose;
      if (pose) { kept = null; return; }
      if (!kept) letGo();
    },
    setPlayback(speed, reverse) {
      playSpeed = Math.max(0.1, Math.min(3, Number.isFinite(speed) ? speed : 1));
      playReverse = Boolean(reverse);
      if (action) action.timeScale = playSpeed * (playReverse ? -1 : 1);
    },
    playback() {
      const duration = action?.getClip().duration ?? 0;
      const time = action && duration ? ((action.time % duration) + duration) % duration : 0;
      return { move: action ? clipName : null, speed: playSpeed, reverse: playReverse, paused, time, duration };
    },
    keepFrame() {
      const bones: Record<string, [number, number, number, number]> = {};
      const round = (v: number) => Math.round(v * 1e5) / 1e5;
      for (const [name, bone] of jointBones()) bones[name] = [round(bone.quaternion.x), round(bone.quaternion.y), round(bone.quaternion.z), round(bone.quaternion.w)];
      const root = base?.body.joints[0], rootBone = root ? jointBones().get(root.name) : undefined;
      const at: [number, number, number] = rootBone ? [round(rootBone.position.x), round(rootBone.position.y), round(rootBone.position.z)] : [0, 0, 0];
      const duration = action?.getClip().duration ?? 0;
      const time = action && duration ? ((action.time % duration) + duration) % duration : 0;
      return { frame: { bones, root: at }, face: currentExpression, move: action ? clipName : null, time: Math.round(time * 1000) / 1000 };
    },
    setKeptFrame(frame) {
      kept = frame;
      if (frame) { held = null; return; }
      if (!held) letGo();
    },
    jointPositions(names) {
      const bones = jointBones(), out: Record<string, [number, number, number]> = {};
      for (const name of names) { const bone = bones.get(name); if (bone) { bone.getWorldPosition(tmp); out[name] = [tmp.x, tmp.y, tmp.z]; } }
      return out;
    },
    project(points) {
      const width = container.clientWidth, heightPx = container.clientHeight;
      return points.map((p) => {
        tmp.set(p[0] ?? 0, p[1] ?? 0, p[2] ?? 0).project(camera);
        return tmp.z > 1 || tmp.z < -1 ? null : [((tmp.x + 1) / 2) * width, ((1 - tmp.y) / 2) * heightPx];
      });
    },
    unproject: (x, y, through) => screenToWorld(x, y, through),
    setClipTime(seconds) {
      if (!action || !Number.isFinite(seconds)) return;
      action.time = ((seconds % action.getClip().duration) + action.getClip().duration) % action.getClip().duration;
      mixer.update(0);
      const other = companion?.action;
      if (other) { const length = other.getClip().duration; other.time = ((seconds % length) + length) % length; companion!.mixer.update(0); }
    },
    setCompanion(next) {
      if (!next) { dropCompanion(); return; }
      if (companion && companion.clip === next.clip && companion.place === next.place) return;
      if (companion && companion.clip === next.clip) { companion.place = next.place; companion.avatar.root.position.x = next.place === 'beside' ? COMPANION_GAP : 0; return; }
      makeCompanion(next.clip, next.place);
    },
    async capturePreview(options){
      // The picture is drawn by the stage's own renderer. A second renderer must never draw this scene:
      // three keeps one shadow node (and one shadow render target) per light for every renderer, and the
      // first time another renderer meets that target it marks its textures for upload again, so the
      // stage destroys its own shadow textures while its draw calls still use them.
      if(disposed)throw new Error('Character stage closed.');
      const width=Math.max(1,Math.round(options?.width??container.clientWidth)),heightPx=Math.max(1,Math.round(options?.height??container.clientHeight));
      const oldCamera=camera.clone(),oldTarget=controls.target.clone(),oldPortrait=portrait,oldAnchor=portraitAnchor,oldRenderTarget=renderer.getRenderTarget();
      const target=new RenderTarget(width,heightPx,{type:UnsignedByteType});target.texture.colorSpace=SRGBColorSpace;
      let pixels:Promise<import('three').TypedArray>;
      try{portraitSize={width,height:heightPx};camera.aspect=width/heightPx;camera.updateProjectionMatrix();frameAvatar(options?.framing??portrait??'full',options?.anchor??portraitAnchor);if(options?.turn){const offset=camera.position.clone().sub(controls.target).applyAxisAngle(new Vector3(0,1,0),options.turn*Math.PI/180);camera.position.copy(controls.target).add(offset);camera.lookAt(controls.target);}renderer.setRenderTarget(target);renderer.render(scene,camera);pixels=renderer.readRenderTargetPixelsAsync(target,0,0,width,heightPx);}
      catch(error){target.dispose();throw error;}
      finally{renderer.setRenderTarget(oldRenderTarget);portraitSize=null;camera.copy(oldCamera);controls.target.copy(oldTarget);portrait=oldPortrait;portraitAnchor=oldAnchor;controls.update();}
      try{const source=await pixels;const bytes=previewRGBA(source as Uint8Array,width,heightPx,backend==='WebGL');
        const canvas=document.createElement('canvas');canvas.width=width;canvas.height=heightPx;canvas.getContext('2d')!.putImageData(new ImageData(bytes,width,heightPx),0,0);return canvas.toDataURL('image/png');
      }finally{target.dispose();}
    },
    async exportModel(options) {
      if (disposed) throw new Error('Character stage closed.');
      const mesh = avatar.mesh;
      if (!mesh?.skeleton) throw new Error('This body has no skeleton to export.');
      const idle = clips.find((one) => one.name === recipe.animations.idle) ?? clips.find((one) => one.name === 'Idle') ?? null;
      const own = base && base.mesh === mesh ? base : null;
      const made = exportTree({
        root: avatar.root,
        skeleton: mesh.skeleton,
        ...(own ? { body: { mesh, geometry: own.owned, material: own.material, undressed: dressed && dressed.mesh === mesh ? { index: dressed.index, groups: dressed.groups } : null } } : {}),
        options,
        idle,
      });
      return { glb: await exportGlb(made.tree, made.animations, options.detail), count: made.count };
    },
    setEnvironment(next) { if (environment) scene.remove(environment); environment = next; if (next) scene.add(next); },
    frameAvatar,
    resetView,
    focusFace,
    lookFrom,
    setOrbit(azimuth, elevation, distance) {
      const d = Math.max(controls.minDistance, distance);
      controls.maxDistance = Math.max(controls.maxDistance, d * 1.5);
      camera.far = Math.max(camera.far, d * 10);
      camera.updateProjectionMatrix();
      const a = (azimuth * Math.PI) / 180, e = (Math.max(-89, Math.min(89, elevation)) * Math.PI) / 180;
      camera.position.set(
        controls.target.x + Math.sin(a) * Math.cos(e) * d,
        controls.target.y + Math.sin(e) * d,
        controls.target.z + Math.cos(a) * Math.cos(e) * d,
      );
      controls.update();
    },
    turnView(degrees) {
      const offset = camera.position.clone().sub(controls.target);
      offset.applyAxisAngle(new Vector3(0, 1, 0), (-degrees * Math.PI) / 180);
      camera.position.copy(controls.target).add(offset);
      controls.update();
    },
    zoomView(factor) {
      const offset = camera.position.clone().sub(controls.target);
      const distance = Math.max(controls.minDistance, Math.min(controls.maxDistance, offset.length() * factor));
      camera.position.copy(controls.target).add(offset.setLength(distance));
      controls.update();
    },
    async startPaint(paint) {
      painting?.dispose();
      painting = await startMusclePaint({ scene, camera, controls, canvas: renderer.domElement, paint });
      avatar.root.visible = false;
      boneLines.visible = false;
      if (jointDots) jointDots.visible = false;
      return painting;
    },
    stopPaint() {
      painting?.dispose();
      painting = null;
      avatar.root.visible = true;
      applyView();
    },
    onChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    dispose() {
      disposed=true;
      clearTapes();
      tapeMaterial.dispose();
      tapeFocusMaterial.dispose();
      painting?.dispose();
      painter?.dispose();
      if (hair?.group) disposeHair(hair.group);
      for (const material of hair?.ownHidden ?? []) material.visible = true;
      undress();
      renderer.setAnimationLoop(null);
      resize.disconnect();
      viewCube?.dispose();
      controls.dispose();
      mixer.stopAllAction();
      if (base) {
        base.mesh.geometry = base.source;
        base.mesh.material = base.material;
        base.owned.dispose();
        base.arms.dispose();
        base.quadWire?.dispose();
      }
      motionRequest++;
      dropCompanion();
      avatar.dispose();
      for (const one of [clay, ghost, wire, normals, dotMaterial] as Material[]) one.dispose();
      boneLines.geometry.dispose();
      (boneLines.material as Material).dispose();
      jointDots?.geometry.dispose();
      grid.geometry.dispose();
      (grid.material as Material).dispose();
      floor.geometry.dispose();
      (floor.material as Material).dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
