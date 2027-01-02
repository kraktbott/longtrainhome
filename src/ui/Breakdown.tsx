import { CAR } from '../content/cars';
import { ENCOUNTER_TUNING as E } from '../content/routes';
import { FIND } from '../content/finds';
import { specialtyOf } from '../content/specialties';
import { soloEarnings } from '../core/economy';
import { guardPower } from '../core/encounter';
import { formatNumber, formatPercent, formatRate } from '../core/format';
import { reportOf, type Car, type GameState } from '../core/game';

/** Why this car earns what it earns, one plain line per reason. */
export function Breakdown({ game, car }: { game: GameState; car: Car }) {
  const index = game.train.findIndex((c) => c.id === car.id);
  const report = reportOf(game);
  const own = report.cars[index];
  const spec = CAR[car.kind];
  if (spec.base === 0) {
    return (
      <p className="note">
        Gives <b className="num">{formatNumber(guardPower(car.level))}</b> protection to cars up to {car.trinket === 'owl' ? E.owlReach : E.guardReach} slots
        away, and half as much to the rest. Guards don’t earn coins, but they keep cargo safe on Scenic and Wild routes.
      </p>
    );
  }
  if (!own) {
    return <p className="note">In storage, so it earns nothing. On the train it would start from {formatRate(soloEarnings(car))}/s.</p>;
  }
  const sides = [
    { link: report.links[index - 1], other: game.train[index - 1] },
    { link: report.links[index], other: game.train[index + 1] },
  ];
  return (
    <table className="breakdown">
      <tbody>
        <tr><th>Level {car.level}</th><td>{formatRate(own.solo)}/s</td></tr>
        {sides.map(({ link, other }, i) => {
          if (!link || !other || (!link.effect && !link.secret)) return null;
          return (
            <tr key={i} className={link.effect > 0 ? 'good' : link.effect < 0 ? 'bad' : ''}>
              <th>{link.flavor}<small>next to the {CAR[other.kind].name}</small></th>
              <td>{formatPercent(link.effect)}</td>
            </tr>
          );
        })}
        {own.farBonus > 0 && <tr className="good"><th>{FIND.chef.name}<small>from cars two slots away</small></th><td>{formatPercent(own.farBonus)}</td></tr>}
        {own.specialtyBonus > 0 && <tr className="good"><th>{specialtyOf(car.kind, car.specialty)?.name}<small>its own specialty</small></th><td>{formatPercent(own.specialtyBonus)}</td></tr>}
        {own.gifts.map(({ from, amount }) => {
          const giver = game.train[from];
          return giver && <tr key={from} className="good"><th>{specialtyOf(giver.kind, giver.specialty)?.name}<small>from the {CAR[giver.kind].name}</small></th><td>{formatPercent(amount)}</td></tr>;
        })}
        {own.trinketBonus > 0 && car.trinket && <tr className="good"><th>{FIND[car.trinket].name}</th><td>{formatPercent(own.trinketBonus)}</td></tr>}
        {report.earningTypes > 1 && (
          <tr><th>Variety<small>{report.earningTypes} kinds of car on the train</small></th><td>×{report.variety.toFixed(2)}</td></tr>
        )}
        <tr className="total"><th>Earns</th><td>{formatRate(own.earnings)}/s</td></tr>
      </tbody>
    </table>
  );
}
