import type { ChoiceOption, ChoiceStep } from '../../engine/types';
import type { TaskApi } from '../../engine/taskApi';
import { Panel } from '../ui/Panel';
import { HINT_FACTOR, Options } from './Options';

export function ChoiceTask({ step, api, onContinue }: { step: ChoiceStep; api: TaskApi; onContinue: (o: ChoiceOption) => void }) {
  return (
    <Panel title={step.prompt}>
      <Options options={step.options} hint={step.hint} practice={api.practice}
        onPick={(o, first, hinted) => {
          if (first) api.record(step.id, { domain: step.domain, topic: step.topic, earned: step.points * o.score * (hinted ? HINT_FACTOR : 1), max: step.points, critical: !!o.critical, note: o.score < 1 ? o.feedback : 'You used a hint for this decision.', better: step.options.find((x) => x.score === 1)?.text });
          else if (!o.critical) api.correct(step.id);
          if (o.setFlag) api.setFlag(o.setFlag);
          api.sfx(o.critical ? 'alert' : o.score >= 1 ? 'good' : 'bad');
          if (o.reaction) api.say(o.reaction);
        }}
        onContinue={onContinue} />
    </Panel>
  );
}
