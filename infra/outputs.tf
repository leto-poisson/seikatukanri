output "api_url" {
  description = "アプリの「サーバーURL」欄に入れる値"
  value       = aws_apigatewayv2_stage.default.invoke_url
}
