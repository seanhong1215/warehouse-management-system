import { STORAGE_KEYS } from '../../data/localRepositories';
import { emptyShipment, type ShipmentFormValues } from './shipmentSchema';

interface ShipmentDraft { schemaVersion: 1; activeStep: number; values: ShipmentFormValues; }

export function readShipmentDraft(): ShipmentDraft {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.draft);
    if (!raw) return { schemaVersion: 1, activeStep: 0, values: structuredClone(emptyShipment) };
    const parsed = JSON.parse(raw) as ShipmentDraft;
    if (parsed.schemaVersion !== 1 || !parsed.values) throw new Error('Unsupported draft');
    return parsed;
  } catch {
    localStorage.removeItem(STORAGE_KEYS.draft);
    return { schemaVersion: 1, activeStep: 0, values: structuredClone(emptyShipment) };
  }
}

export function saveShipmentDraft(values: ShipmentFormValues, activeStep: number) {
  localStorage.setItem(STORAGE_KEYS.draft, JSON.stringify({ schemaVersion: 1, activeStep, values } satisfies ShipmentDraft));
}

export function clearShipmentDraft() { localStorage.removeItem(STORAGE_KEYS.draft); }

