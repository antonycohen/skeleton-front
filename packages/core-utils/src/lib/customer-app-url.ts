type Origin = { protocol: string; hostname: string };

/**
 * The customer app's origin, seen from the back office's own address: each environment's back office
 * sits next to its app (`bo.skeleton.example` ↔ `app.skeleton.example`, `bo-preprod.skeleton.example` ↔ `app-preprod.skeleton.example`,
 * `localhost:4400` ↔ `localhost:4200`). Null on an address that follows neither shape.
 */
export function customerAppOrigin({ protocol, hostname }: Origin): string | null {
  if (hostname === 'localhost' || hostname === '127.0.0.1') return `${protocol}//${hostname}:4200`;
  const match = /^bo(-[a-z0-9]+)?\.(.+)$/.exec(hostname);
  return match ? `${protocol}//app${match[1] ?? ''}.${match[2]}` : null;
}

/**
 * The customer app's address of a workspace's screen (`/dashboard`, `/settings/teams`…), for staff to
 * send to the customer; null where the customer app's origin is unknown.
 */
export function customerAppUrl(workspaceId: string, path: string, origin: Origin = window.location): string | null {
  const base = customerAppOrigin(origin);
  return base ? `${base}/w/${workspaceId}${path.startsWith('/') ? path : `/${path}`}` : null;
}
