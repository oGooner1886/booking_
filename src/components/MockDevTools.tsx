import { useState } from 'react';
import { mockSimulation, resetMockStore } from '../mocks/store';

type MockDevToolsProps = {
  onReset: () => void;
};

export function MockDevTools({ onReset }: MockDevToolsProps) {
  const [forceConflict, setForceConflict] = useState(mockSimulation.forceNextConflict);
  const [forceServerError, setForceServerError] = useState(
    mockSimulation.forceNextServerError,
  );

  const syncFlags = () => {
    setForceConflict(mockSimulation.forceNextConflict);
    setForceServerError(mockSimulation.forceNextServerError);
  };

  return (
    <details
      onToggle={syncFlags}
      className="border-t border-neutral-200 pt-4 text-xs text-neutral-600"
    >
      <summary className="cursor-pointer select-none text-neutral-500 hover:text-neutral-900">
        Mock API (MSW): симуляция 409 / 500 и сброс данных
      </summary>

      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1.5">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={forceConflict}
              onChange={(e) => {
                const checked = e.target.checked;
                mockSimulation.forceNextConflict = checked;
                setForceConflict(checked);
              }}
            />
            <span>Вернуть 409 Conflict на следующий POST/PATCH</span>
          </label>

          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={forceServerError}
              onChange={(e) => {
                const checked = e.target.checked;
                mockSimulation.forceNextServerError = checked;
                setForceServerError(checked);
              }}
            />
            <span>Вернуть 500 на следующий запрос</span>
          </label>
        </div>

        <button
          type="button"
          onClick={() => {
            resetMockStore();
            setForceConflict(false);
            setForceServerError(false);
            onReset();
          }}
          className="self-start rounded-md border border-neutral-300 bg-white px-2.5 py-1.5 text-neutral-700 hover:bg-neutral-50"
        >
          Сбросить демо-данные
        </button>
      </div>
    </details>
  );
}
