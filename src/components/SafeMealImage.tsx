import { useEffect, useState } from 'react';
import { Image, ImageStyle, StyleProp } from 'react-native';

type SafeMealImageProps = {
  uri?: string | null;
  style?: StyleProp<ImageStyle>;
};

export default function SafeMealImage({ uri, style }: SafeMealImageProps) {
  const normalizedUri = uri?.trim() ?? '';
  const [hasLoadError, setHasLoadError] = useState(false);

  useEffect(() => {
    setHasLoadError(false);
  }, [normalizedUri]);

  if (!normalizedUri || hasLoadError) {
    return null;
  }

  return <Image source={{ uri: normalizedUri }} style={style} onError={() => setHasLoadError(true)} />;
}
