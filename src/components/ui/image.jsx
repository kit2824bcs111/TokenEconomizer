import * as React from "react";

const FALLBACK_IMAGE_URL = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><rect width="640" height="360" fill="#171717"/><path d="M170 250l95-100 70 70 45-45 90 75" fill="none" stroke="#555" stroke-width="12"/><circle cx="230" cy="105" r="20" fill="#555"/></svg>',
)}`;

const Image = React.forwardRef(({ src, onError, ...props }, ref) => {
  const [failedSource, setFailedSource] = React.useState(null);
  const failed = failedSource === src;

  React.useEffect(() => setFailedSource(null), [src]);

  const handleError = (event) => {
    if (!failed) setFailedSource(src);
    onError?.(event);
  };

  return <img ref={ref} src={!src || failed ? FALLBACK_IMAGE_URL : src} onError={handleError} {...props} />;
});

Image.displayName = "Image";

export { Image };
