// CSS Module imports (*.module.scss) — returns a keyed object
declare module '*.module.scss' {
  const styles: { readonly [className: string]: string };
  export default styles;
}

declare module '*.module.sass' {
  const styles: { readonly [className: string]: string };
  export default styles;
}

// Global stylesheet imports (no .module. in filename) — side-effect only
declare module '*.scss' {
  const content: undefined;
  export default content;
}

declare module '*.sass' {
  const content: undefined;
  export default content;
}

declare module '*.css' {
  const content: undefined;
  export default content;
}
