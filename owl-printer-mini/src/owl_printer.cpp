#include "owl_printer.h"
#include "drivers/owl_motor.h"

#define NBYTES_PER_LINE 48
#define MAX_NLINES 600

struct PrinterDes {
  PrinterState state;
  uint8_t buffer[MAX_NLINES][NBYTES_PER_LINE];
  uint16_t r_index;
  uint16_t w_index;
  uint16_t buf_size;
  SemaphoreHandle_t lock;
  SemaphoreHandle_t sem_data_ready;
  uint8_t pause;

  float temp;
  float volt;
  int lack_paper;
};

static PrinterDes pdes;

static void pdes_init() {
  memset(&pdes, 0, sizeof(pdes));
  pdes.state = PState_Ready;
  pdes.lock = xSemaphoreCreateMutex();
  pdes.sem_data_ready = xSemaphoreCreateBinary();
}

void printer_init() {
  adc_init();
  owl_gpio_init();
  ble_init();
  phead_init();
  pdes_init();
}

/**
 * 打印任务 - 等待END包触发，然后连续打印全部缓冲数据.
 */
void printer_run() {
  // 阻塞等待 sem_data_ready（由 printer_flush 在收到END包时给出）
  if (xSemaphoreTake(pdes.sem_data_ready, portMAX_DELAY) != pdTRUE) {
    return;
  }

  // 循环打印，直到缓冲区为空
  for (;;) {
    if (xSemaphoreTake(pdes.lock, 20) != pdTRUE) {
      break;
    }

    if (pdes.buf_size == 0) {
      xSemaphoreGive(pdes.lock);
      break;  // 缓冲区空，回到等待END状态
    }

    uint16_t nlines = 100;
    nlines = nlines <= pdes.buf_size ? nlines : pdes.buf_size;
    uint16_t r_index = pdes.r_index;

    pdes.buf_size -= nlines;
    pdes.r_index = (r_index + nlines) % MAX_NLINES;

    xSemaphoreGive(pdes.lock);

    // 打印本批数据
    while (nlines > 0) {
      while (pdes.lack_paper) {
        pdes.pause = 1;
        gpio_led_set_mode(LED_FAST_BLINK_MODE);
        xSemaphoreTake(sem_paper_ready, portMAX_DELAY);
      }
      gpio_led_set_mode(LED_SLOWLY_BLINK_MODE);
      uint8_t *data = pdes.buffer[r_index];
      phead_draw_line(data, NBYTES_PER_LINE);
      nlines -= 1;
      r_index = (r_index + 1) % MAX_NLINES;
    }
  }

  // 打印完成，走纸留出空白方便撕纸
  // 只转动电机不加热，150 步 ≈ 约 1cm 空白
  for (int i = 0; i < 150; i++) {
    motor_run(1);
  }

  gpio_led_set_mode(LED_ALWAYS_ON_MODE);
}

/**
 * 接收BLE数据包 - 只缓冲，不自动唤醒打印机.
 * 打印机只在收到END包时通过 printer_flush() 唤醒，实现"一次性打印".
 */
void printer_accept_packet(uint8_t type, OwlPacket *packet) {
  int taken = 0;
  if (xSemaphoreTake(pdes.lock, 600) == pdTRUE) {
    taken = 1;
    uint16_t w_index = pdes.w_index;

    switch (type) {
      case PKT_TYPE_TEST:
        memset(pdes.buffer[w_index], packet->tdata, NBYTES_PER_LINE);
        pdes.buf_size++;
        pdes.w_index = (w_index + 1) % MAX_NLINES;
        break;
      case PKT_TYPE_DATA:
        memcpy(pdes.buffer[w_index], packet->data, NBYTES_PER_LINE);
        pdes.buf_size++;
        pdes.w_index = (w_index + 1) % MAX_NLINES;
        break;
    }

    if (pdes.buf_size > MAX_NLINES) {
      Serial.println("[WARNING]: printer buffer overflow!");
      if (pdes.w_index >= pdes.r_index) {
        pdes.buf_size = pdes.w_index - pdes.r_index;
      } else {
        pdes.buf_size = MAX_NLINES - pdes.r_index + pdes.w_index;
      }
    }

    xSemaphoreGive(pdes.lock);
  }

  if (taken == 0) {
    Serial.printf("[WARNING]: drop packet of type (0x%x)\n", type);
  }
}

/**
 * END包到达时调用: 唤醒打印机一次性连续打印全部缓冲数据.
 */
void printer_flush() {
  if (pdes.buf_size > 0) {
    xSemaphoreGive(pdes.sem_data_ready);
  }
}

float printer_get_temp() { return pdes.temp; }
float printer_get_volt() { return pdes.volt; }
float printer_get_lack_paper() { return pdes.lack_paper; }

void printer_set_status(float temp, float volt, int lack) {
  pdes.temp = temp;
  pdes.volt = volt;
  pdes.lack_paper = lack;
}

PrinterState printer_get_state() { return pdes.state; }
void printer_set_pause(uint8_t pause) { pdes.pause = pause; }
uint8_t printer_get_pause() { return pdes.pause; }
