import { ExternalLink } from 'lucide-react'
import { Button } from '../../components/ui/button'

export default function TwoStrangersPanel(): React.JSX.Element {
  return (
    <div className="flex flex-1 items-center justify-center bg-muted/20 p-8">
      <div className="flex max-w-md flex-col items-center gap-4 rounded-xl border bg-card p-6 text-center shadow-sm">
        <ExternalLink className="size-6 text-muted-foreground" />
        <div>
          <h1 className="text-base font-semibold">TwoStrangers 翻译</h1>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            网页正在应用窗口中加载。聊天消息会在原文下方显示中文，中文输入翻译后会填入原聊天输入框，不会自动发送。
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void window.api.openTwoStrangers()}>
          重新打开网页
        </Button>
      </div>
    </div>
  )
}
