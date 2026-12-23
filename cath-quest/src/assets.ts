/**
 * ASSET MANIFEST. Placeholder art is drawn in code. To replace any of it, put the finished file in
 * public/assets/... and add a line here. No scene, engine or content file needs to change.
 *
 *   backgrounds: { ward: { kind: 'video', src: 'assets/backgrounds/hospital/ward.mp4' } }
 *   characters:  { ahmed: { default: 'assets/characters/ahmed-neutral.png', worried: 'assets/characters/ahmed-worried.png' } }
 *
 * Backgrounds should be 16:9. Character images should be transparent, waist-up, 400 x 560 proportions.
 */
import type { Emotion } from './engine/types';

export interface MediaAsset { kind: 'image' | 'video'; src: string }
export const assetOverrides: {
  backgrounds: Partial<Record<string, MediaAsset>>;
  characters: Partial<Record<string, { default: string } & Partial<Record<Emotion, string>>>>;
} = { backgrounds: {}, characters: {} };
