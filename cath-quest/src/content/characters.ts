import type { CharacterDef } from '../engine/types';

export const characters: CharacterDef[] = [
  { id: 'ahmed', name: 'Mr. Ahmed', role: 'Patient, 64', voice: { gender: 'male', pitch: 0.82, rate: 0.92 } },
  { id: 'mentor', name: 'Dr. Hassan', role: 'Senior interventional cardiologist', voice: { gender: 'male', pitch: 1.0, rate: 1.0 } },
  { id: 'nurse', name: 'Sister Mona', role: 'Cath lab nurse', voice: { gender: 'female', pitch: 1.08, rate: 1.0 } },
  { id: 'tech', name: 'Karim', role: 'Cath lab technician', voice: { gender: 'male', pitch: 1.15, rate: 1.04 } },
  { id: 'assistant', name: 'Dr. Salma', role: 'Assistant physician', voice: { gender: 'female', pitch: 1.0, rate: 1.02 } },
];
