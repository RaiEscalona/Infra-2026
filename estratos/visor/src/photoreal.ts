import type { Map as MLMap } from 'maplibre-gl';

/** Google Photorealistic 3D Tiles vía deck.gl (carga perezosa; solo si existe VITE_GOOGLE_MAPS_KEY). */
export const GOOGLE_KEY = import.meta.env.VITE_GOOGLE_MAPS_KEY as string | undefined;
let overlay: any = null;

export async function enablePhotoreal(map: MLMap, onCredits?: (s: string) => void) {
  if (!GOOGLE_KEY) throw new Error('Falta VITE_GOOGLE_MAPS_KEY');
  // deck.gl se carga desde CDN solo al activar este modo (no pesa en el bundle inicial).
  const cdn = (m: string) => import(/* @vite-ignore */ `https://esm.sh/${m}`);
  const [{ MapboxOverlay }, { Tile3DLayer }, { Tiles3DLoader }] = await Promise.all([
    cdn('@deck.gl/mapbox@9.1.14'), cdn('@deck.gl/geo-layers@9.1.14'), cdn('@loaders.gl/3d-tiles@4.3.4'),
  ]);
  const layer = new Tile3DLayer({
    id: 'google-3d',
    data: 'https://tile.googleapis.com/v1/3dtiles/root.json',
    loader: Tiles3DLoader,
    loadOptions: { fetch: { headers: { 'X-GOOG-API-KEY': GOOGLE_KEY } } },
    operation: 'terrain+draw',
    onTilesetLoad: (ts: any) => {
      ts.options.onTraversalComplete = (sel: any[]) => {
        const c = new Set<string>();
        sel.forEach((t) => (t.content?.gltf?.asset?.copyright ?? '').split(';').forEach((x: string) => x && c.add(x.trim())));
        onCredits?.([...c].join('; '));
        return sel;
      };
    },
  } as any);
  if (!overlay) { overlay = new MapboxOverlay({ interleaved: true, layers: [layer] }); map.addControl(overlay as any); }
  else overlay.setProps({ layers: [layer] });
}

export function disablePhotoreal(map: MLMap) {
  if (overlay) { map.removeControl(overlay as any); overlay = null; }
}
