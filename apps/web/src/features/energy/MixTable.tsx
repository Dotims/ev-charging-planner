import { useTranslation } from 'react-i18next';
import type { DailyMix } from '../../api/types';
import { percent } from '../../lib/format';
import { FUEL_ORDER, fuelColor } from './fuels';

export function MixLegend() {
  const { t } = useTranslation();
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      {FUEL_ORDER.map((fuel) => (
        <li key={fuel} className="flex items-center gap-1.5">
          <span
            className="size-2.5 rounded-sm"
            style={{ background: fuelColor(fuel) }}
            aria-hidden
          />
          {t(`fuel.${fuel}`)}
        </li>
      ))}
    </ul>
  );
}

export function MixTable({ data }: { data: DailyMix }) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language;
  const share = (dayIndex: number, fuel: string) =>
    data.days[dayIndex]?.mix?.find((entry) => entry.fuel === fuel)?.share;

  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-muted hover:text-fg">{t('energy.showTable')}</summary>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[28rem] text-left tabular-nums">
          <thead className="text-muted">
            <tr>
              <th className="py-1.5 pr-4 font-medium">{t('energy.source')}</th>
              {data.days.map((day) => (
                <th key={day.date} className="py-1.5 pr-4 font-medium">
                  {t(`dayTitle.${day.label}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {FUEL_ORDER.map((fuel) => (
              <tr key={fuel} className="border-t border-line">
                <td className="py-1.5 pr-4">{t(`fuel.${fuel}`)}</td>
                {data.days.map((day, index) => {
                  const value = share(index, fuel);
                  return (
                    <td key={day.date} className="py-1.5 pr-4">
                      {value === undefined ? '–' : percent(value, locale)}
                    </td>
                  );
                })}
              </tr>
            ))}
            <tr className="border-t border-line font-semibold">
              <td className="py-1.5 pr-4">{t('energy.total')}</td>
              {data.days.map((day) => (
                <td key={day.date} className="py-1.5 pr-4">
                  {day.cleanShare === null ? '–' : percent(day.cleanShare, locale)}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </details>
  );
}
