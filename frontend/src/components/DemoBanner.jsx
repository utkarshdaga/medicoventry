import { useState } from "react";
import { FlaskConical, KeyRound, RotateCcw } from "lucide-react";
import { resetDemo } from "../lib/transport";
import { Modal, Button } from "./ui";

// Shown only in the public web demo build.
export default function DemoBanner() {
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="no-print shrink-0 flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 text-sm bg-brand-700 text-white">
      <span className="flex items-center gap-2 font-medium">
        <FlaskConical size={16} aria-hidden="true" />
        Live demo
      </span>
      <span className="hidden md:inline text-brand-100">
        Sample pharmacy data. Runs entirely in your browser, so try anything: bill, edit stock, delete.
      </span>
      <span className="md:hidden text-brand-100">Sample data · best on a laptop</span>
      <span className="flex items-center gap-1.5 text-brand-100">
        <KeyRound size={14} aria-hidden="true" />
        Admin password: <code className="font-mono font-semibold text-white">demo1234</code>
      </span>
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="ml-auto flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium bg-white/10 hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
      >
        <RotateCcw size={14} aria-hidden="true" />
        Reset demo
      </button>

      {confirming && (
        <Modal
          title="Reset the demo?"
          onClose={() => setConfirming(false)}
          footer={
            <>
              <Button variant="secondary" onClick={() => setConfirming(false)}>
                Cancel
              </Button>
              <Button variant="primary" onClick={resetDemo} icon={RotateCcw}>
                Reset
              </Button>
            </>
          }
        >
          <p className="text-sm text-gray-600 dark:text-gray-300">
            This discards your bills and edits and reloads fresh sample data.
          </p>
        </Modal>
      )}
    </div>
  );
}
