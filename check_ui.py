"""Optional browser regression checks. Run with Playwright and Chromium."""
import json
import os
from threading import Thread

from playwright.sync_api import sync_playwright, expect

import app


def check(browser):
    page = browser.new_page(color_scheme='dark', viewport=dict(width=1400,height=950))
    errors = []
    page.on('pageerror',lambda exc:errors.append(str(exc)))
    page.set_default_timeout(5000)
    page.goto(url)
    page.wait_for_selector('.hero')

    def settled():
        page.wait_for_selector('#out:not(.busy) table')
        assert not errors, errors
        assert not page.inner_text('#error')
        assert page.evaluate('document.body.scrollWidth <= window.innerWidth')

    def theme(value):
        assert page.get_attribute('html','data-theme') == value
        bg = page.locator('section').first.evaluate('el=>getComputedStyle(el).backgroundColor')
        assert bg == ('rgb(23, 35, 44)' if value=='dark' else 'rgb(255, 255, 255)'), bg

    def graph():
        return page.locator('.chart polyline').first.evaluate('el=>getComputedStyle(el).stroke')

    settled()
    theme('dark')
    dark = graph()
    assert dark != 'none'
    page.emulate_media(color_scheme='light')
    page.wait_for_selector('html[data-theme=light]')
    theme('light')
    assert dark != graph()
    page.select_option('#theme','dark')
    page.fill('#initial','32100')
    page.fill('#commission','0.3')
    page.fill('#minimum','2')
    page.fill('#fx','1')
    page.fill('#ter','0.5')
    page.fill('#resetYear','3')
    settled()
    assert '77.100' in page.inner_text('#out')
    with page.expect_download() as download:
        page.click('#save')
    plan = json.loads(download.value.path().read_text())
    assert plan['inputs']['ter'] == .5
    for key in ('resetYear','renewal','ter','commission','minimum','fx'):
        del plan['inputs'][key]
    def load():
        page.set_input_files('#importer',dict(name='old.json',mimeType='application/json',
                                             buffer=json.dumps(plan).encode()))
    load()
    expect(page.locator('#ter')).to_have_value('0')
    settled()
    for tab in ('history','stress','property','portfolio'):
        page.click('[data-tab='+tab+']')
        settled()
        theme('dark')
        if tab=='history':
            assert 'Aritmetički prosek' in page.inner_text('#out')
            assert 'Nema podataka' in page.inner_text('#out')
            page.fill('#start','2006')
            settled()
            assert page.locator('.note').count()
        page.select_option('#metric','1')
        page.select_option('#theme','light')
        theme('light')
        page.select_option('#theme','dark')
        theme('dark')
    page.reload()
    page.wait_for_selector('.hero')
    theme('dark')
    page.click('nav a')
    page.wait_for_selector('.hero')
    theme('dark')
    with page.expect_download() as download:
        page.click('#save')
    plan = json.loads(download.value.path().read_text())
    del plan['inputs']['renewal'], plan['inputs']['resetYear'], plan['inputs']['fee']
    plan['inputs']['budget'] = 2345
    load()
    expect(page.locator('#budget')).to_have_value('2345')
    for i in range(6):
        page.locator('nav button').nth(i).click()
        if i==1:
            page.wait_for_selector('#matrix table')
        if i==3:
            page.wait_for_selector('#stressCsv')
        settled()
        page.select_option('#theme','light')
        theme('light')
        page.select_option('#theme','dark')
        theme('dark')
    page.set_viewport_size(dict(width=390,height=844))
    for route in ('/housing','/'):
        page.goto(url+route)
        page.wait_for_selector('.hero')
        page.click('#edit')
        theme('dark')
        settled()
    page.select_option('#theme','system')
    theme('light')
    assert not errors,errors
    print('Browser checks passed')


if __name__=='__main__':
    with app.ThreadingHTTPServer(('127.0.0.1',0),app.Handler) as server, sync_playwright() as pw:
        url=f'http://127.0.0.1:{server.server_port}'
        Thread(target=server.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
        try:
            check(browser)
        finally:
            browser.close()
            server.shutdown()
