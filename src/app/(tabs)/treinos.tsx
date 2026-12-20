import { View } from 'react-native';

import { Card, Screen, T } from '@/components/ui';
import type { WorkoutSessionRow } from '@/db/tables';
import { useLiveQuery } from '@/hooks/useLiveQuery';
import { fmt, formatLongDate, strings } from '@/i18n';
import { colors, spacing } from '@/theme';

const s = strings.workouts;

/**
 * Treinos: histórico dos treinos feitos (etapa 6). O treino avulso fica na aba Avulso.
 */
export default function WorkoutsScreen() {
  const { rows: history } = useLiveQuery<HistoryRow>(
    `SELECT ws.*,
       (SELECT COUNT(DISTINCT sl.exercise_id) FROM set_logs sl
        WHERE sl.session_id = ws.id AND sl.deleted_at IS NULL) AS done_exercises
     FROM workout_sessions ws
     WHERE ws.deleted_at IS NULL AND ws.finished_at IS NOT NULL
     ORDER BY ws.finished_at DESC LIMIT 30`,
    [],
    ['workout_sessions', 'set_logs'],
  );
  return (
    <Screen>
      <T variant="h1">{s.title}</T>
      <View style={{ gap: spacing.sm }}>
        <T variant="title">{s.history}</T>
        {history.length === 0 ? (
          <Card>
            <T variant="body" color={colors.textSecondary}>
              {s.historyEmpty}
            </T>
          </Card>
        ) : (
          history.map((h) => <HistoryItem key={h.id} session={h} />)
        )}
      </View>
    </Screen>
  );
}

type HistoryRow = WorkoutSessionRow & { done_exercises: number };

/** Um treino feito: data, duração, exercícios feitos e como foi. */
function HistoryItem({ session }: { session: HistoryRow }) {
  const count = session.done_exercises;
  const h = strings.history;
  const feeling = session.feeling ? strings.finish.feelings[session.feeling].toLowerCase() : null;
  return (
    <Card style={{ gap: 2 }}>
      <T variant="label">{formatLongDate(new Date(session.finished_at ?? session.started_at))}</T>
      <T variant="caption" color={colors.textSecondary}>
        {fmt(count === 1 ? h.itemOne : h.item, { minutes: Math.max(1, Math.round((session.duration_s ?? 0) / 60)), count })}
        {feeling ? ` · ${fmt(h.feeling, { feeling })}` : ''}
      </T>
    </Card>
  );
}
