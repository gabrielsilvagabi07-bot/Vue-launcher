import { lunaCall } from "./luna";
export async function exec(command: string, timeout = 8000) {
  const result = await lunaCall(
    "luna://org.webosbrew.hbchannel.service/exec",
    { command },
    timeout,
  );
  return String(result.stdoutString || "");
}
