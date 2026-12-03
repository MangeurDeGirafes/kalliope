import * as THREE from 'three';
import type { Physics } from '../core/Physics';
import type { WeaponAction, WeaponId } from '../weapons/WeaponManager';
import { LIGHTING } from '../config';

/**
 * Vue à la troisième personne : caméra par-dessus l'épaule et modèle du runner.
 *
 * La caméra « des yeux » reste la référence du jeu (visée, tirs, grappin) ; seule
 * la caméra de rendu recule derrière l'épaule, juste le temps de dessiner l'image,
 * et vise le point exact que vise le joueur : le réticule central reste juste.
 */

/** État du joueur lu par le modèle pour choisir sa pose. */
export interface RunnerState {
  feet: THREE.Vector3;
  yaw: number;
  pitch: number;
  speed: number;
  vy: number;
  grounded: boolean;
  crouched: boolean;
  sliding: boolean;
  wallRunning: boolean;
  wallSide: number;
  dashing: boolean;
  grappling: boolean;
  grapplePoint: THREE.Vector3;
  alive: boolean;
  weapon: WeaponId;
  action: { kind: WeaponAction; age: number; arm: number };
}

interface Limb {
  upper: THREE.Group;
  lower: THREE.Group;
}

/** Couche un anneau (plan XY) à l'horizontale, ouvert vers -z. */
const FLAT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);

/** Runner stylisé (blocs), membres articulés, armes visibles selon l'arme en main. */
export class RunnerModel {
  readonly root = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly hips = new THREE.Group();
  private readonly torso = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly legs: Limb[] = [];
  private readonly arms: Limb[] = [];
  private readonly hands: THREE.Object3D[] = [];
  /** Pièces d'armes, visibles seulement quand l'arme correspondante est en main. */
  private readonly weaponParts: { obj: THREE.Object3D; weapon: WeaponId }[] = [];
  private readonly arcGeo = new THREE.RingGeometry(0.8, 1, 32, 1, Math.PI * 0.05, Math.PI * 0.9);
  private readonly ringGeo = new THREE.RingGeometry(0.88, 1, 48, 1, 0, Math.PI * 2);
  private readonly muzzle = new THREE.Object3D();
  private readonly inkMats: [THREE.MeshBasicMaterial, THREE.MeshBasicMaterial];
  private readonly arc: THREE.Mesh;
  private readonly arcMat: THREE.MeshBasicMaterial;
  private phase = 0;
  private lean = 0;
  private crouch = 0;
  private air = 0;
  private roll = 0;
  private fall = 0;
  private spin = 0;
  private readonly tmp = new THREE.Vector3();
  private readonly tmpQ = new THREE.Quaternion();

  constructor(scene: THREE.Scene) {
    // Silhouette d'avatar en blocs : grosse veste jaune à bandes réfléchissantes,
    // liserés vert néon, t-shirt noir, jean, baskets blanches, cheveux en pics.
    // Légère émission partout : le personnage reste lisible dans la nuit.
    const std = (hex: number, rough: number, emissive: number, metal = 0.1) =>
      new THREE.MeshStandardMaterial({ color: hex, metalness: metal, roughness: rough, emissive, emissiveIntensity: 1 });
    // Jaune vif presque auto-éclairé : il doit claquer sous la pluie, comme un gilet de chantier
    const jacket = std(0xffd81f, 0.5, 0x9a7400);
    const lining = std(0xc9a215, 0.6, 0x4a3600);
    const shirt = std(0x121318, 0.8, 0x040406);
    const denim = std(0x3b4c66, 0.85, 0x121c2c);
    const denimLight = std(0x6a7c98, 0.8, 0x10161f);
    const sneaker = std(0xe8ebf1, 0.5, 0x3a3e46);
    const sole = std(0x2a2c34, 0.7, 0x050506);
    const skin = std(0x8d5a3b, 0.7, 0x2e1a0e, 0);
    const hair = std(0x1b130f, 0.55, 0x060403);
    const metal = std(0x7a8498, 0.35, 0x141a26, 0.6);
    const glow = (hex: number, k = 2.6) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k * LIGHTING.neon), toneMapped: false });
    this.inkMats = [glow(0x00e5ff), glow(0xff2bd6)];
    const reflect = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.86, 0.9, 0.97).multiplyScalar(1.25), toneMapped: false });
    const trim = glow(0x7dff3a, 2.1);
    const chain = glow(0xe8dcae, 1.2);
    const dark = new THREE.MeshBasicMaterial({ color: 0x0a0a0c });
    const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D, rx = 0, rz = 0) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.rotation.set(rx, 0, rz);
      parent.add(m);
      return m;
    };

    this.root.add(this.body);
    this.body.scale.setScalar(0.92);
    this.hips.position.y = 0.82;
    this.body.add(this.hips);
    box(0.5, 0.16, 0.3, denim, 0, 0, 0, this.hips);

    // Jambes en blocs : jean, revers clair, grosses baskets
    for (const side of [-1, 1]) {
      const upper = new THREE.Group();
      upper.position.set(side * 0.13, -0.04, 0);
      box(0.24, 0.38, 0.27, denim, 0, -0.19, 0, upper);
      const lower = new THREE.Group();
      lower.position.y = -0.38;
      box(0.23, 0.24, 0.26, denim, 0, -0.12, 0, lower);
      box(0.26, 0.07, 0.29, denimLight, 0, -0.25, 0, lower);
      box(0.27, 0.15, 0.4, sneaker, 0, -0.33, -0.05, lower);
      box(0.28, 0.045, 0.41, sole, 0, -0.41, -0.05, lower);
      box(0.012, 0.06, 0.2, sole, side * 0.137, -0.33, -0.04, lower);
      upper.add(lower);
      this.hips.add(upper);
      this.legs.push({ upper, lower });
    }

    // Buste : t-shirt noir sous une veste jaune ouverte, très large
    this.hips.add(this.torso);
    box(0.46, 0.62, 0.28, shirt, 0, 0.34, 0, this.torso);
    box(0.72, 0.7, 0.15, jacket, 0, 0.36, 0.13, this.torso);
    for (const side of [-1, 1]) {
      box(0.3, 0.7, 0.21, jacket, side * 0.21, 0.36, -0.06, this.torso);
      box(0.02, 0.66, 0.2, lining, side * 0.065, 0.36, -0.07, this.torso);
      // Bandes réfléchissantes, devant
      box(0.31, 0.055, 0.012, reflect, side * 0.21, 0.5, -0.172, this.torso);
      box(0.31, 0.055, 0.012, reflect, side * 0.21, 0.24, -0.172, this.torso);
      // Haut col montant
      box(0.11, 0.22, 0.3, jacket, side * 0.27, 0.78, -0.01, this.torso);
    }
    // Bandes réfléchissantes, dos et flancs
    box(0.73, 0.055, 0.012, reflect, 0, 0.5, 0.207, this.torso);
    box(0.73, 0.055, 0.012, reflect, 0, 0.24, 0.207, this.torso);
    box(0.012, 0.055, 0.36, reflect, 0.362, 0.5, 0.02, this.torso);
    box(0.012, 0.055, 0.36, reflect, -0.362, 0.5, 0.02, this.torso);
    box(0.6, 0.22, 0.11, jacket, 0, 0.78, 0.14, this.torso);
    box(0.62, 0.022, 0.12, trim, 0, 0.9, 0.14, this.torso);
    // Ourlet vert néon et petite chaîne
    box(0.74, 0.04, 0.38, trim, 0, 0.02, 0.03, this.torso);
    box(0.15, 0.012, 0.01, chain, 0, 0.6, -0.146, this.torso);
    box(0.03, 0.045, 0.01, chain, 0, 0.55, -0.147, this.torso);

    // Tête en cube, visage simple et cheveux en pics
    this.head.position.y = 0.68;
    this.torso.add(this.head);
    box(0.14, 0.08, 0.14, skin, 0, 0.03, 0, this.head);
    box(0.38, 0.38, 0.38, skin, 0, 0.25, 0, this.head);
    for (const side of [-1, 1]) {
      box(0.075, 0.05, 0.02, dark, side * 0.085, 0.27, -0.195, this.head);
      box(0.1, 0.022, 0.02, hair, side * 0.09, 0.325, -0.196, this.head, 0, -side * 0.25);
    }
    box(0.08, 0.016, 0.02, dark, 0, 0.15, -0.195, this.head);
    box(0.41, 0.1, 0.41, hair, 0, 0.45, 0.005, this.head);
    box(0.41, 0.24, 0.09, hair, 0, 0.34, 0.165, this.head);
    box(0.06, 0.2, 0.36, hair, 0.19, 0.37, 0.02, this.head);
    box(0.06, 0.2, 0.36, hair, -0.19, 0.37, 0.02, this.head);
    const spikes: [number, number, number, number, number][] = [
      [0, 0.55, 0.05, -0.5, 0],
      [-0.12, 0.54, 0.02, -0.3, 0.45],
      [0.12, 0.54, 0.02, -0.3, -0.45],
      [-0.06, 0.53, -0.12, 0.35, 0.25],
      [0.07, 0.53, -0.12, 0.35, -0.2],
      [0, 0.46, 0.2, -1.1, 0],
      [-0.14, 0.45, 0.17, -0.9, 0.5],
      [0.14, 0.45, 0.17, -0.9, -0.5],
      [-0.2, 0.46, -0.04, 0, 0.9],
      [0.2, 0.46, -0.04, 0, -0.9],
    ];
    for (const [x, y, z, rx, rz] of spikes) box(0.11, 0.22, 0.11, hair, x, y, z, this.head, rx, rz);

    // Bras : manches bouffantes jaunes, bande réfléchissante, poignet vert, main
    for (const side of [-1, 1]) {
      const upper = new THREE.Group();
      upper.position.set(side * 0.44, 0.6, 0.01);
      box(0.3, 0.14, 0.32, jacket, 0, 0.02, 0, upper);
      box(0.27, 0.36, 0.3, jacket, 0, -0.13, 0, upper);
      box(0.276, 0.05, 0.306, reflect, 0, -0.2, 0, upper);
      const lower = new THREE.Group();
      lower.position.y = -0.32;
      box(0.25, 0.26, 0.28, jacket, 0, -0.1, 0, lower);
      box(0.26, 0.04, 0.29, trim, 0, -0.235, 0, lower);
      const hand = new THREE.Object3D();
      hand.position.y = -0.33;
      box(0.15, 0.15, 0.15, skin, 0, 0, 0, hand);
      lower.add(hand);
      upper.add(lower);
      this.torso.add(upper);
      this.arms.push({ upper, lower });
      this.hands.push(hand);
    }

    // Armes visibles : lames sur les avant-bras, pistolet et monowire en main droite, poings gorille
    for (let i = 0; i < 2; i++) {
      const blade = new THREE.Group();
      blade.position.set(0, -0.16, -0.16);
      blade.rotation.x = 0.25;
      box(0.03, 0.85, 0.07, this.inkMats[i === 1 ? 0 : 1], 0, -0.42, 0, blade);
      box(0.07, 0.14, 0.09, metal, 0, 0, 0, blade);
      this.arms[i].lower.add(blade);
      this.weaponParts.push({ obj: blade, weapon: 'blades' });
    }
    const pistol = new THREE.Group();
    box(0.07, 0.28, 0.12, metal, 0, -0.13, -0.03, pistol);
    box(0.075, 0.17, 0.02, this.inkMats[1], 0, -0.13, 0.035, pistol);
    this.muzzle.position.set(0, -0.3, -0.03);
    pistol.add(this.muzzle);
    this.hands[1].add(pistol);
    this.weaponParts.push({ obj: pistol, weapon: 'pistol' });
    const wire = new THREE.Group();
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.02, 6, 16), this.inkMats[0]);
    coil.rotation.y = Math.PI / 2;
    wire.add(coil);
    box(0.014, 0.55, 0.014, this.inkMats[0], 0, -0.32, 0, wire);
    this.hands[1].add(wire);
    this.weaponParts.push({ obj: wire, weapon: 'monowire' });
    const fistGlow = glow(0xffa040, 2.2);
    for (const hand of this.hands) {
      const fist = new THREE.Group();
      box(0.28, 0.28, 0.3, metal, 0, -0.05, 0, fist);
      box(0.29, 0.045, 0.31, fistGlow, 0, 0.05, 0, fist);
      hand.add(fist);
      this.weaponParts.push({ obj: fist, weapon: 'gorilla' });
    }

    // Arc lumineux des coups (vu de dos, la traînée des lames n'existe plus)
    this.arcMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    this.arc = new THREE.Mesh(this.arcGeo, this.arcMat);
    this.arc.frustumCulled = false;
    this.arc.visible = false;
    scene.add(this.arc);

    this.root.visible = false;
    scene.add(this.root);
  }

  setInk(right: number, left: number): void {
    this.inkMats[0].color.set(right).multiplyScalar(2.6 * LIGHTING.neon);
    this.inkMats[1].color.set(left).multiplyScalar(2.6 * LIGHTING.neon);
  }

  setVisible(visible: boolean): void {
    this.root.visible = visible;
    if (!visible) this.arc.visible = false;
  }

  /** Bout du canon du pistolet (monde), pour faire partir les tirs de la main. */
  muzzleWorld(out: THREE.Vector3): THREE.Vector3 {
    return this.muzzle.getWorldPosition(out);
  }

  /** Main gauche (monde) : départ du câble du grappin. */
  leftHand(out: THREE.Vector3): THREE.Vector3 {
    return this.hands[0].getWorldPosition(out);
  }

  update(dt: number, s: RunnerState): void {
    const k = (rate: number) => 1 - Math.exp(-rate * dt);
    // Armes : seule l'arme en main est visible
    for (const p of this.weaponParts) p.obj.visible = p.weapon === s.weapon;

    this.root.position.copy(s.feet);
    this.root.rotation.y = s.yaw;

    // Grandeurs lissées qui pilotent la pose
    const crouchTarget = s.sliding ? 1 : s.crouched ? 0.6 : 0;
    this.crouch += (crouchTarget - this.crouch) * k(14);
    this.air += ((s.grounded || s.wallRunning ? 0 : 1) - this.air) * k(10);
    const leanTarget = s.dashing ? 0.55 : s.sliding ? -0.35 : Math.min(0.25, s.speed * 0.015);
    this.lean += (leanTarget - this.lean) * k(10);
    this.roll += ((s.wallRunning ? -s.wallSide * 0.38 : 0) - this.roll) * k(10);
    this.fall += ((s.alive ? 0 : 1) - this.fall) * k(5);

    const runAmount = s.grounded || s.wallRunning ? Math.min(1, s.speed / 9) * (1 - this.crouch * 0.85) : 0;
    this.phase += dt * (4 + s.speed * 0.85) * (runAmount > 0.05 ? 1 : 0);
    const sw = Math.sin(this.phase);
    const cw = Math.cos(this.phase);

    // Corps : hauteur (glissade), penché, roulis du wall-run, chute à la mort
    this.body.position.y = -this.crouch * 0.42;
    this.body.rotation.set(this.lean + this.fall * 1.45, 0, this.roll);
    this.body.position.z = this.fall * 0.6;

    // Jambes
    const [lL, lR] = this.legs;
    let thighL = sw * 0.85 * runAmount;
    let thighR = -sw * 0.85 * runAmount;
    let kneeL = -(0.15 + Math.max(0, -cw) * 1.1) * runAmount;
    let kneeR = -(0.15 + Math.max(0, cw) * 1.1) * runAmount;
    if (this.air > 0.01) {
      const tuck = s.vy > 0 ? 0.9 : 0.45;
      thighL = THREE.MathUtils.lerp(thighL, tuck, this.air);
      thighR = THREE.MathUtils.lerp(thighR, -0.25, this.air);
      kneeL = THREE.MathUtils.lerp(kneeL, -1.4, this.air);
      kneeR = THREE.MathUtils.lerp(kneeR, -0.7, this.air);
    }
    if (this.crouch > 0.01) {
      // Glissade : une jambe tendue devant, l'autre repliée
      thighL = THREE.MathUtils.lerp(thighL, 1.35, this.crouch);
      kneeL = THREE.MathUtils.lerp(kneeL, -0.1, this.crouch);
      thighR = THREE.MathUtils.lerp(thighR, 0.55, this.crouch);
      kneeR = THREE.MathUtils.lerp(kneeR, -1.9, this.crouch);
    }
    if (s.dashing) {
      thighL = -0.5;
      thighR = 0.4;
      kneeL = -0.9;
      kneeR = -0.5;
    }
    lL.upper.rotation.x = thighL;
    lR.upper.rotation.x = thighR;
    lL.lower.rotation.x = kneeL;
    lR.lower.rotation.x = kneeR;

    // Bras : balancier de course, puis pose d'arme et d'action par-dessus
    const [aL, aR] = this.arms;
    let shL = -sw * 0.7 * runAmount + this.air * -0.4;
    let shR = sw * 0.7 * runAmount + this.air * -0.4;
    let elL = 0.6 + runAmount * 0.5;
    let elR = 0.6 + runAmount * 0.5;
    let sideL = -0.12 - this.air * 0.5;
    let sideR = 0.12 + this.air * 0.5;
    const aim = Math.PI / 2 + s.pitch;
    if (s.weapon === 'pistol') {
      shR = aim;
      elR = 0;
      sideR = -0.08;
    } else if (s.weapon === 'gorilla') {
      shL = 0.7 + shL * 0.4;
      shR = 0.7 + shR * 0.4;
      elL = elR = 1.3;
    }
    if (s.dashing) {
      shL = shR = -0.7;
      elL = elR = 0.3;
    }
    const a = s.action;
    this.arc.visible = false;
    if (a.kind === 'slash' && a.age < 0.3) {
      const t = a.age / 0.3;
      const swing = Math.sin(t * Math.PI);
      if (a.arm === 0) {
        shR = THREE.MathUtils.lerp(2.2, 0.9, t);
        sideR = THREE.MathUtils.lerp(0.9, -0.8, t);
        elR = 0.2;
      } else {
        shL = THREE.MathUtils.lerp(2.2, 0.9, t);
        sideL = THREE.MathUtils.lerp(-0.9, 0.8, t);
        elL = 0.2;
      }
      this.showArc(s, a.arm === 0 ? 1 : -1, 2.1, 0.1 + 0.25 * swing, this.inkMats[a.arm === 0 ? 0 : 1].color, t);
    } else if (a.kind === 'punch' && a.age < 0.3) {
      const t = a.age / 0.3;
      const thrust = Math.sin(Math.min(1, t * 1.6) * Math.PI);
      if (a.arm === 0) {
        shR = THREE.MathUtils.lerp(0.7, aim, thrust);
        elR = 1.3 * (1 - thrust);
      } else {
        shL = THREE.MathUtils.lerp(0.7, aim, thrust);
        elL = 1.3 * (1 - thrust);
      }
    } else if (a.kind === 'whip' && a.age < 0.45) {
      const t = a.age / 0.45;
      shR = t < 0.4 ? THREE.MathUtils.lerp(1, 3, t / 0.4) : THREE.MathUtils.lerp(3, 1.2, (t - 0.4) / 0.6);
      elR = 0.3;
      if (t > 0.4) this.showArc(s, 1, 7, 0.06, this.inkMats[0].color, (t - 0.4) / 0.6);
    } else if (a.kind === 'spin' && a.age < 0.85) {
      shL = shR = 1.6;
      sideL = -1.4;
      sideR = 1.4;
      elL = elR = 0;
      this.showArc(s, 1, 11, 0.12, this.inkMats[0].color, a.age / 0.85, true);
    } else if (a.kind === 'slam' && a.age < 0.35) {
      shL = shR = 2.6 - a.age * 4;
      elL = elR = 0.4;
    } else if (a.kind === 'shot' && a.age < 0.12 && s.weapon === 'pistol') {
      shR = aim + 0.25 * (1 - a.age / 0.12);
    }
    // Rotation propre au balayage chargé du monowire
    this.spin = a.kind === 'spin' && a.age < 0.85 ? (a.age / 0.85) * Math.PI * 4 : 0;
    this.body.rotation.y = this.spin;
    // Grappin : bras gauche tendu vers le point d'accroche
    if (s.grappling) {
      this.root.updateMatrixWorld(true);
      const local = this.torso.worldToLocal(this.tmp.copy(s.grapplePoint));
      local.sub(aL.upper.position).normalize();
      shL = Math.atan2(-local.z, -local.y);
      sideL = Math.atan2(local.x, Math.hypot(local.y, local.z)) * -1;
      elL = 0.05;
    }
    aL.upper.rotation.set(shL, 0, sideL);
    aR.upper.rotation.set(shR, 0, sideR);
    aL.lower.rotation.x = elL;
    aR.lower.rotation.x = elR;

    // Tête et buste suivent un peu la visée verticale
    this.torso.rotation.x = -s.pitch * 0.25 + (this.crouch > 0.5 ? -0.3 : 0);
    this.head.rotation.x = -s.pitch * 0.45;
    this.root.updateMatrixWorld(true);
  }

  /** Arc lumineux horizontal autour du personnage (lames, fouet, balayage). */
  private showArc(s: RunnerState, side: number, radius: number, width: number, color: THREE.Color, t: number, full = false): void {
    if (t >= 1) return;
    this.arc.visible = true;
    this.arc.position.set(s.feet.x, s.feet.y + 1.15 - this.crouch * 0.4, s.feet.z);
    // Anneau couché, ouvert vers l'avant du personnage
    this.tmpQ.setFromAxisAngle(this.tmp.set(0, 1, 0), s.yaw + (full ? t * Math.PI * 4 : side * (0.5 - t) * 1.2) + Math.PI * 0.05);
    this.arc.quaternion.copy(this.tmpQ).multiply(FLAT);
    this.arc.geometry = full ? this.ringGeo : this.arcGeo;
    // Épaisseur du trait : l'anneau est étiré en hauteur seulement pour les arcs courts
    this.arc.scale.set(radius, radius, 1);
    void width;
    this.arcMat.color.copy(color).multiplyScalar(0.6);
    this.arcMat.opacity = (1 - t) * 0.9;
  }
}

/** Caméra par-dessus l'épaule, avec collision contre le décor. */
export class ThirdPersonView {
  readonly model: RunnerModel;
  private readonly physics: Physics;
  private dist = 3.3;
  private readonly savedPos = new THREE.Vector3();
  private readonly savedQuat = new THREE.Quaternion();
  private applied = false;
  private readonly f = new THREE.Vector3();
  private readonly r = new THREE.Vector3();
  private readonly dir = new THREE.Vector3();
  private readonly target = new THREE.Vector3();

  constructor(scene: THREE.Scene, physics: Physics) {
    this.physics = physics;
    this.model = new RunnerModel(scene);
  }

  /** Distance actuelle caméra ↔ yeux (le modèle est masqué s'il remplit l'écran). */
  get cameraDistance(): number {
    return this.dist;
  }

  /**
   * Place la caméra de rendu derrière l'épaule droite, orientée vers `aimPoint`.
   * À appeler juste avant le rendu, puis `restore()` juste après.
   */
  apply(camera: THREE.PerspectiveCamera, aimPoint: THREE.Vector3, dt: number): void {
    this.savedPos.copy(camera.position);
    this.savedQuat.copy(camera.quaternion);
    this.applied = true;
    const eye = this.savedPos;
    this.f.set(0, 0, -1).applyQuaternion(this.savedQuat);
    this.r.set(-this.f.z, 0, this.f.x);
    if (this.r.lengthSq() < 1e-6) this.r.set(1, 0, 0);
    this.r.normalize();
    // Position voulue : derrière, un peu au-dessus et à droite
    this.target.copy(eye).addScaledVector(this.r, 0.85).addScaledVector(this.f, -3.3);
    this.target.y += 0.55;
    this.dir.subVectors(this.target, eye);
    const want = this.dir.length();
    this.dir.divideScalar(want);
    const hit = this.physics.raycast(eye, this.dir, want + 0.3);
    const allowed = hit ? Math.max(0.35, hit.distance - 0.3) : want;
    // Rapproche tout de suite si un mur gêne, recule en douceur ensuite
    this.dist = allowed < this.dist ? allowed : this.dist + (allowed - this.dist) * (1 - Math.exp(-5 * dt));
    camera.position.copy(eye).addScaledVector(this.dir, this.dist);
    camera.lookAt(aimPoint);
    camera.updateMatrixWorld();
  }

  restore(camera: THREE.PerspectiveCamera): void {
    if (!this.applied) return;
    camera.position.copy(this.savedPos);
    camera.quaternion.copy(this.savedQuat);
    camera.updateMatrixWorld();
    this.applied = false;
  }
}
