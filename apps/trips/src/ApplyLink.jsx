import React from 'react';
import {loginHref} from './authModel.js';
export function ApplyLink({id, children, className, returnHash}) {
  const {pathname, search, hash} = window.location;
  const query = new URLSearchParams(search);
  const day = query.get('day');
  if (/^0[1-3]$/.test(day ?? '')) query.set('day', day.slice(1));
  const back = pathname + (query.size ? `?${query}` : '') + (returnHash ?? hash);
  return (
    <a className={className} href={loginHref({id, back})}>
      {children}
    </a>
  );
}
