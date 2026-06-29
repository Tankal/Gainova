import { useMemo, useState } from 'react';
import { LayoutChangeEvent, Text, View } from 'react-native';

type ChartSeries = {
  key: string;
  label: string;
  color: string;
  values: Array<number | null>;
};

type MeasurementTrendChartProps = {
  labels: string[];
  series: ChartSeries[];
  axisColor: string;
  textColor: string;
  mutedTextColor: string;
};

const CHART_HEIGHT = 152;
const CHART_PADDING_LEFT = 28;
const CHART_PADDING_RIGHT = 10;
const CHART_PADDING_TOP = 14;
const CHART_PADDING_BOTTOM = 18;

function hasValue(value: number | null | undefined): value is number {
  return value !== null && value !== undefined && Number.isFinite(value);
}

export default function MeasurementTrendChart({
  labels,
  series,
  axisColor,
  textColor,
  mutedTextColor,
}: MeasurementTrendChartProps) {
  const [chartWidth, setChartWidth] = useState(0);

  const handleLayout = (event: LayoutChangeEvent) => {
    const nextWidth = Math.round(event.nativeEvent.layout.width);
    if (nextWidth > 0 && nextWidth !== chartWidth) {
      setChartWidth(nextWidth);
    }
  };

  const geometry = useMemo(() => {
    const allValues = series.flatMap((item) => item.values.filter(hasValue));

    if (chartWidth <= 0 || labels.length === 0 || allValues.length === 0) {
      return null;
    }

    const drawableWidth = Math.max(1, chartWidth - CHART_PADDING_LEFT - CHART_PADDING_RIGHT);
    const drawableHeight = Math.max(1, CHART_HEIGHT - CHART_PADDING_TOP - CHART_PADDING_BOTTOM);
    const minValue = Math.min(...allValues);
    const maxValue = Math.max(...allValues);
    const range = maxValue - minValue || 1;
    const stepX = labels.length === 1 ? 0 : drawableWidth / (labels.length - 1);

    const yTicks = [maxValue, minValue + range / 2, minValue];

    const plottedSeries = series.map((item) => {
      const dots = item.values.map((value, index) => {
        if (!hasValue(value)) {
          return null;
        }

        return {
          index,
          value,
          x: CHART_PADDING_LEFT + stepX * index,
          y:
            CHART_PADDING_TOP +
            drawableHeight -
            ((value - minValue) / range) * drawableHeight,
        };
      });

      const segments = [];
      for (let i = 0; i < dots.length - 1; i += 1) {
        const start = dots[i];
        const end = dots[i + 1];

        if (!start || !end) {
          continue;
        }

        const deltaX = end.x - start.x;
        const deltaY = end.y - start.y;
        const width = Math.sqrt(deltaX * deltaX + deltaY * deltaY);

        segments.push({
          key: `${item.key}-${start.index}-${end.index}`,
          left: start.x + deltaX / 2 - width / 2,
          top: start.y + deltaY / 2 - 1.5,
          width,
          angle: (Math.atan2(deltaY, deltaX) * 180) / Math.PI,
        });
      }

      const validValues = item.values.filter(hasValue);

      return {
        ...item,
        dots: dots.filter(Boolean) as Array<NonNullable<(typeof dots)[number]>>,
        segments,
        stats:
          validValues.length > 0
            ? {
                min: Math.min(...validValues),
                max: Math.max(...validValues),
                latest: validValues[validValues.length - 1],
              }
            : null,
      };
    });

    return {
      plottedSeries,
      yTicks,
      chartBottom: CHART_HEIGHT - CHART_PADDING_BOTTOM,
    };
  }, [chartWidth, labels, series]);

  return (
    <View onLayout={handleLayout} style={{ gap: 10 }}>
      <View style={{ height: CHART_HEIGHT }}>
        {geometry ? (
          <View style={{ height: CHART_HEIGHT }}>
            {geometry.yTicks.map((tick, index) => {
              const ratio =
                geometry.yTicks.length === 1 ? 0 : index / (geometry.yTicks.length - 1);
              const y =
                CHART_PADDING_TOP +
                (CHART_HEIGHT - CHART_PADDING_TOP - CHART_PADDING_BOTTOM) * ratio;

              return (
                <View key={`${tick}-${index}`}>
                  <Text
                    style={{
                      position: 'absolute',
                      left: 0,
                      top: y - 8,
                      width: CHART_PADDING_LEFT - 6,
                      color: mutedTextColor,
                      fontSize: 11,
                      textAlign: 'right',
                    }}
                  >
                    {tick.toFixed(1)}
                  </Text>
                  <View
                    style={{
                      position: 'absolute',
                      left: CHART_PADDING_LEFT,
                      right: CHART_PADDING_RIGHT,
                      top: y,
                      height: 1,
                      backgroundColor: axisColor,
                      opacity: index === geometry.yTicks.length - 1 ? 1 : 0.5,
                    }}
                  />
                </View>
              );
            })}

            {geometry.plottedSeries.map((item) => (
              <View key={item.key}>
                {item.segments.map((segment) => (
                  <View
                    key={segment.key}
                    style={{
                      position: 'absolute',
                      left: segment.left,
                      top: segment.top,
                      width: segment.width,
                      height: 3,
                      borderRadius: 999,
                      backgroundColor: item.color,
                      transform: [{ rotate: `${segment.angle}deg` }],
                    }}
                  />
                ))}
                {item.dots.map((dot) => (
                  <View key={`${item.key}-${dot.index}`}>
                    <View
                      style={{
                        position: 'absolute',
                        left: dot.x - 4,
                        top: dot.y - 4,
                        width: 8,
                        height: 8,
                        borderRadius: 999,
                        backgroundColor: item.color,
                      }}
                    />
                    <Text
                      style={{
                        position: 'absolute',
                        left: dot.x - 16,
                        top: dot.y - 22,
                        width: 32,
                        color: textColor,
                        fontSize: 10,
                        fontWeight: '700',
                        textAlign: 'center',
                      }}
                    >
                      {dot.value.toFixed(1)}
                    </Text>
                  </View>
                ))}
              </View>
            ))}
          </View>
        ) : null}
      </View>

      <View
        style={{
          marginLeft: CHART_PADDING_LEFT,
          marginRight: CHART_PADDING_RIGHT,
          flexDirection: 'row',
          justifyContent: 'space-between',
        }}
      >
        {labels.map((label, index) => (
          <Text
            key={`${label}-${index}`}
            style={{ color: mutedTextColor, fontSize: 12, flex: 1, textAlign: 'center' }}
          >
            {label}
          </Text>
        ))}
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {geometry?.plottedSeries
          .filter((item) => item.stats)
          .map((item) => (
            <View
              key={item.key}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                paddingVertical: 6,
                paddingHorizontal: 10,
                borderRadius: 999,
                backgroundColor: axisColor + '22',
              }}
            >
              <View
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 999,
                  backgroundColor: item.color,
                }}
              />
              <Text style={{ color: textColor, fontSize: 12, fontWeight: '700' }}>
                {item.label}
              </Text>
              <Text style={{ color: mutedTextColor, fontSize: 12 }}>
                Min {item.stats?.min.toFixed(1)} · Son {item.stats?.latest.toFixed(1)} · Max{' '}
                {item.stats?.max.toFixed(1)}
              </Text>
            </View>
          ))}
      </View>
    </View>
  );
}
