import { NOW } from '../data/catalog';

const bootTime = Date.now();
export const simNow = () => NOW + (Date.now() - bootTime);
