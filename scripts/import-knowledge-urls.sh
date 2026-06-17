#!/bin/bash
# 批量导入专业音视频知识资料库URL

DATASET="av_pro_knowledge"

# 定义URL列表
URLS=(
  # 设备厂商
  "https://pro.sony/"
  "https://pro.sony/zh-cn/"
  "https://www.red.com/"
  "https://www.arri.com/"
  "https://www.blackmagicdesign.com/"
  "https://pro-av.panasonic.net/"
  "https://pro.canon/"
  "https://www.aja.com/"
  "https://www.avid.com/"
  "https://www.blackmagicdesign.com/products/davinciresolve"
  "https://professional.dolby.com/"
  "https://www.magewell.com/"
  "https://digico.biz/"
  "https://www.solid-state-logic.com/"
  "https://www.allen-heath.com/"
  "https://www.yamaha.com/proaudio/"
  # 行业资讯
  "https://www.fdtimes.com/"
  "https://www.cined.com/"
  "https://www.cinema-technology.com/"
  "https://nofilmschool.com/"
  "https://www.cnrft.com/"
  "https://www.av01.com/"
  "https://www.ceta.com.cn/"
  "https://107cine.com/"
  "https://www.xitek.com/"
  "https://www.xinpianchang.com/"
)

echo "开始导入知识资料库..."
echo "数据集: $DATASET"
echo "URL数量: ${#URLS[@]}"
echo "================================"

success_count=0
failed_count=0

for url in "${URLS[@]}"; do
  echo ""
  echo "正在导入: $url"
  
  result=$(coze-coding-ai knowledge add --dataset "$DATASET" --url "$url" 2>&1)
  
  if echo "$result" | grep -q "success\|Success\|成功"; then
    echo "✅ 成功: $url"
    ((success_count++))
  else
    echo "❌ 失败: $url"
    echo "   错误: $result"
    ((failed_count++))
  fi
  
  # 添加延迟避免请求过快
  sleep 2
done

echo ""
echo "================================"
echo "导入完成!"
echo "成功: $success_count"
echo "失败: $failed_count"
echo "总计: ${#URLS[@]}"
