variable "region" {
  type    = string
  default = "ap-northeast-1" # 東京
}

variable "sync_token" {
  description = "アプリとサーバーの合言葉。32文字以上のランダム文字列"
  type        = string
  sensitive   = true
  validation {
    condition     = length(var.sync_token) >= 32
    error_message = "sync_token は32文字以上にしてください（openssl rand -hex 24 などで生成）。"
  }
}

variable "allowed_origins" {
  description = "Webアプリを置くURL（例: https://ユーザー名.github.io）"
  type        = list(string)
}

variable "alert_email" {
  description = "予算超過の通知先。空なら予算アラートを作らない"
  type        = string
  default     = ""
}

variable "monthly_budget_usd" {
  type    = string
  default = "1"
}

variable "enable_pitr" {
  description = "DynamoDBの35日間の巻き戻し機能（データ量に応じ少額課金）"
  type        = bool
  default     = true
}
