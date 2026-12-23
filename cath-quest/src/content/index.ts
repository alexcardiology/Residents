import type { ContentPack } from '../engine/types';
import { characters } from './characters';
import { levels } from './levels';

export const DISCLAIMER = 'Educational simulation. Not a validated clinical or procedural training system, and not a source of treatment protocols.';
export const defaultContent: ContentPack = { format: 'cath-quest-content', version: 1, characters, levels };
