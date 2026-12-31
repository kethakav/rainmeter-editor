import React, { useState, useSyncExternalStore } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { fileNameOf } from "@/services/fileName";
import {
  answer,
  cancelDialog,
  DialogRequest,
  getCurrentDialog,
  subscribeToDialog,
} from "./dialogs";
import { pickFiles } from "./files";
import { addImage, readAsPng } from "./imageStore";

type RequestOf<T extends DialogRequest["type"]> = Extract<
  DialogRequest,
  { type: T }
>;

const ConfirmBody = ({ request }: { request: RequestOf<"confirm"> }) => {
  const { title, message, okLabel, cancelLabel } = request.options;
  return (
    <>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{message}</DialogDescription>
      </DialogHeader>
      <DialogFooter className="gap-2">
        <Button variant="outline" onClick={cancelDialog}>
          {cancelLabel ?? "Cancel"}
        </Button>
        <Button onClick={() => answer(() => request.resolve(true))}>
          {okLabel}
        </Button>
      </DialogFooter>
    </>
  );
};

const SaveAsBody = ({ request }: { request: RequestOf<"saveAs"> }) => {
  const [name, setName] = useState(request.suggestedName);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim()) answer(() => request.resolve(name.trim()));
      }}
    >
      <DialogHeader>
        <DialogTitle>Save project</DialogTitle>
        <DialogDescription>
          The project is downloaded as a file, with its images inside. To
          continue later, choose Open and pick that file.
        </DialogDescription>
      </DialogHeader>
      <div className="grid gap-2 py-4">
        <Label htmlFor="project-name">Project name</Label>
        <Input
          id="project-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
        />
      </div>
      <DialogFooter className="gap-2">
        <Button type="button" variant="outline" onClick={cancelDialog}>
          Cancel
        </Button>
        <Button type="submit" disabled={!name.trim()}>
          Download
        </Button>
      </DialogFooter>
    </form>
  );
};

const MissingImagesBody = ({
  request,
}: {
  request: RequestOf<"missingImages">;
}) => {
  const [found, setFound] = useState<Map<string, string>>(new Map());
  const { sources } = request;

  // Files picked for one image also fill in others with a matching name, so
  // selecting a whole folder's images works in one go.
  const pick = async (source?: string) => {
    const files = await pickFiles({ accept: "image/*", multiple: true });
    try {
      const next = new Map(found);
      const add = async (target: string, file: File) =>
        next.set(target, addImage(await readAsPng(file)));
      for (const file of files) {
        const matches = sources.filter(
          (s) => fileNameOf(s).toLowerCase() === file.name.toLowerCase(),
        );
        for (const match of matches) await add(match, file);
      }
      if (source && files.length === 1) await add(source, files[0]);
      if (files.length > 0 && next.size === found.size && !source) {
        toast({ title: "None of these files has a matching name" });
      }
      setFound(next);
    } catch (error) {
      toast({
        title: "Could not use that image",
        description: error instanceof Error ? error.message : String(error),
        variant: "destructive",
      });
    }
  };

  const complete = found.size === sources.length;
  return (
    <>
      <DialogHeader>
        <DialogTitle>Find this project's images</DialogTitle>
        <DialogDescription>
          This project was saved in the Windows app, which keeps images outside
          the file. Pick them again to see them here.
        </DialogDescription>
      </DialogHeader>
      <ul className="grid max-h-64 min-w-0 grid-cols-1 gap-2 overflow-y-auto py-2">
        {sources.map((source) => (
          <li key={source} className="flex items-center gap-2 text-sm">
            <span className="min-w-0 flex-1 truncate" title={source}>
              {fileNameOf(source)}
            </span>
            {found.has(source) && <Check className="h-4 w-4" />}
            <Button
              size="sm"
              variant="outline"
              onClick={() => void pick(source)}
            >
              {found.has(source) ? "Change" : "Choose"}
            </Button>
          </li>
        ))}
      </ul>
      <DialogFooter className="gap-2">
        {sources.length > 1 && !complete && (
          <Button variant="outline" onClick={() => void pick()}>
            Choose all by name
          </Button>
        )}
        <Button onClick={() => answer(() => request.resolve(found))}>
          {complete ? "Open project" : "Open without the rest"}
        </Button>
      </DialogFooter>
    </>
  );
};

/** Renders the dialogs requested through dialogs.ts. */
export const BrowserDialogs: React.FC = () => {
  const request = useSyncExternalStore(subscribeToDialog, getCurrentDialog);
  return (
    <Dialog open={request !== null} onOpenChange={(o) => !o && cancelDialog()}>
      <DialogContent className="sm:max-w-[26rem]">
        {request?.type === "confirm" && <ConfirmBody request={request} />}
        {request?.type === "saveAs" && <SaveAsBody request={request} />}
        {request?.type === "missingImages" && (
          <MissingImagesBody request={request} />
        )}
      </DialogContent>
    </Dialog>
  );
};
