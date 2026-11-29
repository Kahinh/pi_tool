// Données livrées (resources/), lues et validées une fois au chargement de la page.
import harebourgJson from '../../resources/maps/harebourg.json';
import piRulesJson from '../../resources/pi_rules.json';
import { parseArenaMap, type MapResult } from '../features/map';
import { parsePiRules, type RulesResult } from '../features/pi';

export const MAP: MapResult = parseArenaMap(harebourgJson);
export const RULES: RulesResult = parsePiRules(piRulesJson);
