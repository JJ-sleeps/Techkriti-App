import { View } from 'react-native';

import { Badge, Card, Icon, Row, T } from '@/components/ui';
import { catalogFor } from '@/data';
import { istTime } from '@/lib/clock';
import { font, radius, space, useTheme } from '@/theme';
import type { Match, ResultDoc } from '@/types';

const MEDAL = ['#F5C542', '#C0C7D1', '#CD7F32'];

export function resultTitle(r: ResultDoc) {
  const name = catalogFor(`competition:${r.eventKey}`)?.name ?? catalogFor(`hackathon:${r.eventKey}`)?.name ?? r.eventKey;
  return r.label ? `${name} · ${r.label}` : name;
}

/** Leaderboard + knockout rounds for one result doc. */
export function ResultsView({ r, showTitle }: { r: ResultDoc; showTitle?: boolean }) {
  const { c } = useTheme();
  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}>
        <T v="title" style={{ flex: 1 }} numberOfLines={1}>
          {showTitle ? resultTitle(r) : (r.label ?? 'Results')}
        </T>
        <Badge label={r.final ? 'Final' : 'Live'} color={r.final ? c.success : c.warning} icon={r.final ? 'trophy' : 'radio'} />
      </Row>
      <T v="caption" mute>
        Updated {istTime(r.updatedAt)}
      </T>

      {r.standings.length > 0 && (
        <View style={{ gap: 6, marginTop: space.xs }}>
          {r.standings.map((s) => (
            <Row key={`${s.rank}-${s.name}`} gap={space.md}>
              <View
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 14,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: s.rank <= 3 ? MEDAL[s.rank - 1] + '33' : c.surfaceHi,
                }}>
                <T v="caption" color={s.rank <= 3 ? MEDAL[s.rank - 1] : c.textDim} style={{ fontFamily: font.bodyBold }}>
                  {s.rank}
                </T>
              </View>
              <T v="body" style={{ flex: 1 }} numberOfLines={1}>
                {s.name}
              </T>
              {s.score && (
                <T v="caption" dim>
                  {s.score}
                </T>
              )}
            </Row>
          ))}
        </View>
      )}

      {r.rounds.map((round) => (
        <View key={round.name} style={{ gap: 6, marginTop: space.sm }}>
          <T v="label" mute>
            {round.name}
          </T>
          {round.matches.map((m) => (
            <MatchRow key={m.id} m={m} />
          ))}
        </View>
      ))}
    </Card>
  );
}

function MatchRow({ m }: { m: Match }) {
  const { c } = useTheme();
  const side = (name: string, won: boolean, lost: boolean) => (
    <Row gap={4} style={{ flex: 1 }}>
      {won && <Icon name="checkmark-circle" size={14} color={c.success} />}
      <T v="body" numberOfLines={1} color={won ? c.text : lost ? c.textMute : c.textDim} style={{ fontFamily: won ? font.bodyBold : font.body, flexShrink: 1 }}>
        {name}
      </T>
    </Row>
  );
  return (
    <View style={{ borderRadius: radius.sm, backgroundColor: c.surfaceHi, padding: space.sm, gap: 2 }}>
      <Row>
        {side(m.a, m.winner === 'a', m.winner === 'b')}
        <T v="caption" mute>
          vs
        </T>
        {side(m.b, m.winner === 'b', m.winner === 'a')}
      </Row>
      {m.score && (
        <T v="caption" mute>
          {m.score}
        </T>
      )}
    </View>
  );
}
