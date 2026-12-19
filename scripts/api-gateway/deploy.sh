#!/bin/bash
# crowd API 网关部署脚本（幂等）——将请求转发到 FC
#
# 用法：ALIYUN_ACCESS_KEY_ID / ALIYUN_ACCESS_KEY_SECRET（或本地 aliyun 配置）
#   bash scripts/api-gateway/deploy.sh
#
# 对外路径统一为 /qtcloud-crowd/{tasks,partners,settlements}，不再带 /api 前缀；
# provider 后端路径同步为 /{tasks,partners,settlements}。
# API 网关不允许修改已发布 API 的请求路径，因此同名 API 路径变化时删除重建；
# 路径已正确的跳过，新增 API 走 CreateApi。
set -euo pipefail

GROUP_NAME=qtcloud
REGION=cn-hangzhou

# 后端 FC 地址（从 terraform output 获取，或手动填写）
CROWD_FC="https://qtcloudowd-prod-eqpifjcvoh.cn-hangzhou.fcapp.run"

# retry
aliyun_retry() {
  local out
  for i in $(seq 1 8); do
    out=$("$@" 2>&1) && ! echo "$out" | grep -q "i/o timeout\|lookup" && { echo "$out"; return 0; }
    sleep 2
  done
  echo "FAILED: $*" >&2
  return 1
}

# ── 1. 获取分组 ID ──
GROUP_ID=$(aliyun_retry aliyun cloudapi DescribeApiGroups --PageNumber 1 --PageSize 100 |
  python3 -c "
import json,sys
d=json.load(sys.stdin)
for g in d.get('ApiGroupAttributes',{}).get('ApiGroupAttribute',[]):
    if g['GroupName']=='$GROUP_NAME': print(g['GroupId'])
" || true)
if [ -z "$GROUP_ID" ]; then
  echo "ERROR: group $GROUP_NAME not found"
  exit 1
fi
echo "group: $GROUP_ID"

# ── 2. API 定义（名称幂等；既有则更新，无则创建） ──
# 每行：ApiName|方法|请求路径|后端路径
APIS=(
  # tasks
  "qtcloud-crowd-tasks|GET|/qtcloud-crowd/tasks|/tasks"
  "qtcloud-crowd-tasks-put|PUT|/qtcloud-crowd/tasks|/tasks"
  "qtcloud-crowd-tasks-post|POST|/qtcloud-crowd/tasks|/tasks"
  "qtcloud-crowd-task-detail|GET|/qtcloud-crowd/tasks/{id}|/tasks/{id}"
  "qtcloud-crowd-task-detail-put|PUT|/qtcloud-crowd/tasks/{id}|/tasks/{id}"
  "qtcloud-crowd-task-detail-delete|DELETE|/qtcloud-crowd/tasks/{id}|/tasks/{id}"
  "qtcloud-crowd-task-review|POST|/qtcloud-crowd/tasks/{id}/review|/tasks/{id}/review"
  "qtcloud-crowd-task-claim|POST|/qtcloud-crowd/tasks/{id}/claim|/tasks/{id}/claim"
  "qtcloud-crowd-task-deliver|POST|/qtcloud-crowd/tasks/{id}/deliver|/tasks/{id}/deliver"
  # partners
  "qtcloud-crowd-partners|GET|/qtcloud-crowd/partners|/partners"
  "qtcloud-crowd-partners-put|PUT|/qtcloud-crowd/partners|/partners"
  "qtcloud-crowd-partners-post|POST|/qtcloud-crowd/partners|/partners"
  "qtcloud-crowd-partner-detail|GET|/qtcloud-crowd/partners/{id}|/partners/{id}"
  "qtcloud-crowd-partner-detail-put|PUT|/qtcloud-crowd/partners/{id}|/partners/{id}"
  "qtcloud-crowd-partner-detail-delete|DELETE|/qtcloud-crowd/partners/{id}|/partners/{id}"
  "qtcloud-crowd-partner-certify|POST|/qtcloud-crowd/partners/{id}/certify|/partners/{id}/certify"
  # settlements
  "qtcloud-crowd-settlements|GET|/qtcloud-crowd/settlements|/settlements"
  "qtcloud-crowd-settlements-post|POST|/qtcloud-crowd/settlements|/settlements"
  "qtcloud-crowd-settlement-detail|GET|/qtcloud-crowd/settlements/{id}|/settlements/{id}"
  "qtcloud-crowd-settlement-detail-delete|DELETE|/qtcloud-crowd/settlements/{id}|/settlements/{id}"
)

for entry in "${APIS[@]}"; do
  IFS='|' read -r name method reqpath svcpath <<< "$entry"
  SUMMARY=$(aliyun_retry aliyun cloudapi DescribeApis --GroupId "$GROUP_ID" --ApiName "$name" --PageNumber 1 --PageSize 100)
  ROWS=$(printf '%s' "$SUMMARY" | python3 -c "
import json,sys
d=json.load(sys.stdin)
for a in d.get('ApiSummarys',{}).get('ApiSummary',[]):
    if a['ApiName']=='$name': print(f\"{a['ApiId']}|{a.get('ApiPath','')}\")
" || true)

  API_ID=""
  API_PATH=""
  while IFS='|' read -r id path; do
    if [ -n "$id" ]; then
      API_ID="$id"
      API_PATH="$path"
      break
    fi
  done <<< "$ROWS"

  REQ="{\"RequestProtocol\":\"HTTPS\",\"RequestHttpMethod\":\"$method\",\"RequestPath\":\"$reqpath\",\"BodyFormat\":\"STREAM\"}"
  SVC="{\"ServiceProtocol\":\"HTTP\",\"ServiceAddress\":\"$CROWD_FC\",\"ServicePath\":\"$svcpath\",\"ServiceHttpMethod\":\"$method\",\"Mock\":\"FALSE\",\"ContentTypeCatagory\":\"CLIENT\",\"ServiceTimeout\":60}"

  if [ -n "$API_ID" ] && [ "$API_PATH" = "$reqpath" ]; then
    echo "api unchanged: $name ($API_ID)"
  else
    if [ -n "$API_ID" ]; then
      echo "delete api: $name ($API_ID) [$API_PATH -> $reqpath]"
      # 已发布 API 需先下线，否则 DeleteApi 报 DependencyViolationApi
      aliyun_retry aliyun cloudapi AbolishApi --GroupId "$GROUP_ID" --ApiId "$API_ID" --StageName RELEASE > /dev/null 2>&1 || true
      sleep 2
      aliyun_retry aliyun cloudapi DeleteApi --GroupId "$GROUP_ID" --ApiId "$API_ID" > /dev/null
      sleep 2
      API_ID=""
    fi
    API_ID=$(aliyun_retry aliyun cloudapi CreateApi \
      --GroupId "$GROUP_ID" --ApiName "$name" --Description "$name" \
      --RequestConfig "$REQ" --ServiceConfig "$SVC" \
      --Visibility PUBLIC --AuthType ANONYMOUS --ResultType JSON --ResultSample '{}' |
      python3 -c "import json,sys; print(json.load(sys.stdin)['ApiId'])")
    echo "created api: $name ($API_ID)"
  fi

  aliyun_retry aliyun cloudapi DeployApi --GroupId "$GROUP_ID" --ApiId "$API_ID" --StageName RELEASE --Description "deploy.sh" > /dev/null 2>&1 || true
done

echo "DONE"
