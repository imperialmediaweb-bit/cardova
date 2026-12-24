import { ComponentType, lazy } from 'react';

export interface LazyPage<P extends object> extends React.FC<P> {
  /** Source file, by which the build lists the page's scripts and styles. */
  file: string;
  /** Loads the page's code, so that it renders at once instead of showing the fallback. */
  preload: () => Promise<void>;
}

/** A page whose code is downloaded when it is first shown, or ahead of time with `preload`. */
export function lazyPage<P extends object>(
  file: string,
  load: () => Promise<{ default: ComponentType<P> }>,
): LazyPage<P> {
  let Ready: ComponentType<P> | null = null;
  const Later = lazy(load) as unknown as ComponentType<P>;
  const Page = (props: P) => {
    const Component = Ready ?? Later;
    return <Component {...props} />;
  };
  Page.file = file;
  Page.preload = async () => {
    Ready = (await load()).default;
  };
  return Page;
}
