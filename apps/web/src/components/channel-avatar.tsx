import {
  Avatar,
  AvatarBadge,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar"

/** 40px channel avatar, with the red live dot when `isLive`. */
export function ChannelAvatar({
  name,
  imageUrl,
  isLive = false,
}: {
  name: string
  imageUrl: string | null
  isLive?: boolean
}) {
  return (
    <Avatar size="lg">
      <AvatarImage src={imageUrl ?? undefined} alt="" />
      <AvatarFallback>{name[0]?.toUpperCase()}</AvatarFallback>
      {isLive && <AvatarBadge className="bg-red-500" />}
    </Avatar>
  )
}
